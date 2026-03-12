// ============================================
// Analysis Engine — Main Orchestrator
// ============================================
// Coordinates the full analysis pipeline:
// 1. Load criteria + URL dictionary
// 2. Group URLs and fetch pages (with caching)
// 3. Score each criterion
// 4. Calculate overall score + seal
// 5. Store results + create Kanban fix cards

import type { SupabaseClient } from '@supabase/supabase-js'
import type { AnalysisConfig, AnalysisProgress, CriterionAnalysisResult, PageFetchResult, PNTPCriterion, UrlMapping } from './types'
import { fetchPageWithFallback, scoreVerificationItems, hashContent } from './scraper'
import { fetchPagesWithFirecrawl, isFirecrawlAvailable, isJsHeavyUrl, fetchJsHeavyPage } from './firecrawl-fetcher'
import { calculateCriterionScore, determineCriterionStatus, compileFinalResult } from './scorer'
import { analyzeWithAI } from './ai-analyzer'
import { crawlPortal, suggestMappings, suggestMappingsWithAI, generateFallbackUrls, CRITERION_PATHS, isBlockedDomain } from './crawler'
import { createNotification } from '@/lib/notifications'

export const ENGINE_VERSION = '3.0.0'
const DELAY_BETWEEN_FETCHES_MS = 500
const FIRECRAWL_CREDIT_WARNING_THRESHOLD = 60

// ── Main Entry Point ─────────────────────────────────

export async function runAnalysis(
  supabase: SupabaseClient,
  analysisId: string,
  config: AnalysisConfig
): Promise<void> {
  const startTime = Date.now()
  let totalTokensInput = 0
  let totalTokensOutput = 0
  let firecrawlCreditsUsed = 0
  const creditsBreakdown = { batch: 0, js_heavy: 0, http_fallback: 0 }

  console.log(`\n${'='.repeat(60)}`)
  console.log(`[Engine v${ENGINE_VERSION}] STARTING ANALYSIS ${analysisId}`)
  console.log(`[Engine v${ENGINE_VERSION}] AI enabled: ${config.includeAiAnalysis}`)
  console.log(`[Engine v${ENGINE_VERSION}] Scope: ${config.criteriaScope}`)
  console.log(`${'='.repeat(60)}\n`)

  try {
    // 1. Update status to running
    await updateProgress(supabase, analysisId, { pct: 0, step: 'Carregando criterios...', total: 0, completed: 0, errors: 0 })

    // 2. Load municipality data
    const { data: municipality, error: munError } = await supabase
      .from('municipalities').select('id, entity_type, portal_url').eq('id', config.municipalityId).single()

    if (munError) console.error(`[Engine] Municipality load error:`, munError.message)
    if (!municipality) throw new Error('Municipio nao encontrado')

    console.log(`[Engine] Municipality: ${municipality.id}, type: ${municipality.entity_type}, portal: ${municipality.portal_url}`)

    // 3. Load applicable criteria
    const { data: allCriteria, error: criteriaError } = await supabase
      .from('pntp_criteria')
      .select('id, code, description, classification, criterion_weight, dimension, dimension_weight, applies_to, requires_pdf, verification_items, is_screenshottable, screenshot_selector, screenshot_target, base_legal, orientacao_verificacao, atualidade_detalhe, dimension_numero')
      .order('sort_order')

    if (criteriaError) console.error(`[Engine] Criteria load error:`, criteriaError.message)
    if (!allCriteria || allCriteria.length === 0) throw new Error('Nenhum criterio encontrado')

    console.log(`[Engine] Loaded ${allCriteria.length} total criteria from DB`)

    const criteria = filterApplicableCriteria(allCriteria as PNTPCriterion[], municipality.entity_type)
    console.log(`[Engine] After entity_type filter (${municipality.entity_type}): ${criteria.length} applicable criteria`)

    // 4. Clean up old auto-discovered URL mappings so AI can re-discover
    const { data: deletedMappings, error: deleteError } = await supabase
      .from('url_dictionaries')
      .delete()
      .eq('municipality_id', config.municipalityId)
      .eq('mapped_by', 'engine')
      .eq('mapped_method', 'auto')
      .select('criterion_code')

    if (deleteError) {
      console.warn(`[Engine] Failed to clean old auto-mappings: ${deleteError.message}`)
    } else if (deletedMappings && deletedMappings.length > 0) {
      console.log(`[Engine] Cleaned ${deletedMappings.length} old auto-discovered URL mappings — will re-discover with AI`)
    }

    // 5. Load URL dictionary (only manually-mapped URLs survive cleanup)
    const { data: urlMappings, error: urlError } = await supabase
      .from('url_dictionaries')
      .select('id, criterion_code, url, url_type, content_selector, status')
      .eq('municipality_id', config.municipalityId)
      .eq('status', 'active')

    if (urlError) console.error(`[Engine] URL dictionary load error:`, urlError.message)

    const urlMap = new Map<string, UrlMapping>()
    for (const m of (urlMappings || [])) {
      urlMap.set(m.criterion_code, m as UrlMapping)
    }

    console.log(`[Engine] URL dictionary: ${urlMap.size} manual mappings loaded`)

    // Filter criteria based on scope
    const scopedCriteria = filterByScope(criteria, config.criteriaScope)
    const totalCriteria = scopedCriteria.length

    // Log mapping coverage
    let mappedCount = scopedCriteria.filter(c => urlMap.has(c.code)).length
    let unmappedCount = totalCriteria - mappedCount
    console.log(`[Engine] Scope '${config.criteriaScope}': ${totalCriteria} criteria (${mappedCount} with URL, ${unmappedCount} without)`)

    // 5. AUTO-CRAWL: discover URLs for unmapped criteria
    if (unmappedCount > 0 && municipality.portal_url) {
      await updateProgress(supabase, analysisId, {
        pct: 3, step: `Descobrindo URLs do portal (${unmappedCount} criterios sem mapeamento)...`, total: totalCriteria, completed: 0, errors: 0
      })

      console.log(`[Engine] Auto-crawl: ${unmappedCount}/${totalCriteria} criteria without URLs, crawling ${municipality.portal_url}`)

      const unmappedCriteria = scopedCriteria.filter(c => !urlMap.has(c.code))
      let newMappingsCount = 0

      // Step A: Crawl portal and match links to criteria
      const { links, error: crawlError } = await crawlPortal(municipality.portal_url)

      if (crawlError) {
        console.warn(`[Engine] Auto-crawl error: ${crawlError}`)
      } else {
        console.log(`[Engine] Auto-crawl found ${links.length} links on portal`)

        // Try AI-powered URL discovery first, fall back to keyword matching
        let suggestions = await suggestMappingsWithAI(
          links,
          unmappedCriteria.map(c => ({ code: c.code, description: c.description, dimension: c.dimension }))
        )

        if (suggestions.length === 0) {
          console.log(`[Engine] AI URL discovery returned 0 results, falling back to keyword matching`)
          suggestions = suggestMappings(
            links,
            unmappedCriteria.map(c => ({ code: c.code, description: c.description, dimension: c.dimension }))
          )
        }

        // AI suggestions are high confidence; keyword suggestions use original confidence levels
        const autoAccepted = suggestions.filter(s => s.confidence === 'high')
        console.log(`[Engine] Auto-crawl: ${suggestions.length} suggestions, ${autoAccepted.length} auto-accepted (high only), ${suggestions.filter(s => s.confidence === 'medium').length} medium skipped`)

        for (const suggestion of autoAccepted) {
          if (urlMap.has(suggestion.criterionCode)) continue

          // Save to url_dictionaries for future analyses
          const { error: saveError } = await supabase.from('url_dictionaries').upsert({
            municipality_id: config.municipalityId,
            criterion_code: suggestion.criterionCode,
            url: suggestion.url,
            url_type: 'direct',
            status: 'active',
            mapped_by: 'engine',
            mapped_method: 'auto',
          }, { onConflict: 'municipality_id,criterion_code' })

          if (saveError) {
            console.warn(`[Engine] Auto-crawl save failed for ${suggestion.criterionCode}: ${saveError.message}`)
          }

          // Add to in-memory map for this analysis
          urlMap.set(suggestion.criterionCode, {
            id: 'auto_' + suggestion.criterionCode,
            criterion_code: suggestion.criterionCode,
            url: suggestion.url,
            url_type: 'direct',
            content_selector: null,
            status: 'active',
          })
          newMappingsCount++
        }
      }

      // Step A.5: Validate AI-discovered URLs against CRITERION_PATHS
      // If AI picked a URL that doesn't match known patterns for that criterion,
      // override with the correct fallback path from the portal.
      if (municipality.portal_url) {
        const origin = new URL(municipality.portal_url).origin
        let overrideCount = 0

        for (const [code, mapping] of urlMap.entries()) {
          if (!mapping.id.startsWith('auto_')) continue // Only check auto-discovered
          const knownPaths = CRITERION_PATHS[code]

          try {
            // First: reject blocked domains (atricon, radardatransparencia, etc.)
            if (isBlockedDomain(mapping.url, code)) {
              if (knownPaths && knownPaths.length > 0) {
                const newUrl = origin + knownPaths[0]
                console.log(`[Engine] Override blocked domain for ${code}: ${mapping.url} → ${newUrl}`)
                urlMap.set(code, { ...mapping, url: newUrl })
              } else {
                console.log(`[Engine] Removing blocked domain URL for ${code}: ${mapping.url}`)
                urlMap.delete(code)
              }
              overrideCount++
              continue
            }

            if (!knownPaths || knownPaths.length === 0) continue

            const urlPath = new URL(mapping.url).pathname.toLowerCase()
            const matchesKnown = knownPaths.some(p => urlPath.includes(p.replace(/^\//, '')))

            if (!matchesKnown) {
              const newUrl = origin + knownPaths[0]
              console.log(`[Engine] Override AI URL for ${code}: ${mapping.url} → ${newUrl}`)
              urlMap.set(code, { ...mapping, url: newUrl })

              // Also update in DB
              await supabase.from('url_dictionaries').upsert({
                municipality_id: config.municipalityId,
                criterion_code: code,
                url: newUrl,
                url_type: 'direct',
                status: 'active',
                mapped_by: 'engine',
                mapped_method: 'auto',
              }, { onConflict: 'municipality_id,criterion_code' })

              overrideCount++
            }
          } catch { /* invalid URL, skip */ }
        }

        if (overrideCount > 0) {
          console.log(`[Engine] Overrode ${overrideCount} AI URLs with CRITERION_PATHS fallbacks`)
        }
      }

      // Step B: Fallback — try common portal paths for still-unmapped criteria
      const stillUnmapped = scopedCriteria.filter(c => !urlMap.has(c.code))
      if (stillUnmapped.length > 0 && municipality.portal_url) {
        const fallbackUrls = generateFallbackUrls(municipality.portal_url, stillUnmapped)
        console.log(`[Engine] Path fallback: trying ${fallbackUrls.size} common paths for ${stillUnmapped.length} unmapped criteria`)

        for (const [code, fallbackUrl] of fallbackUrls) {
          if (urlMap.has(code)) continue
          urlMap.set(code, {
            id: 'fallback_' + code,
            criterion_code: code,
            url: fallbackUrl,
            url_type: 'direct',
            content_selector: null,
            status: 'active',
          })
          newMappingsCount++
        }
      }

      // Update counts
      mappedCount = scopedCriteria.filter(c => urlMap.has(c.code)).length
      unmappedCount = totalCriteria - mappedCount
      console.log(`[Engine] After auto-discovery: ${mappedCount} with URL (+${newMappingsCount} discovered), ${unmappedCount} still unmapped`)
    }

    await updateProgress(supabase, analysisId, {
      pct: 5, step: `Analisando ${totalCriteria} criterios (${mappedCount} com URL)...`, total: totalCriteria, completed: 0, errors: 0
    })

    // 6. Group criteria by URL to avoid redundant fetches
    const urlGroups = groupByUrl(scopedCriteria, urlMap)

    // 7. Fetch unique URLs — Firecrawl batch (preferred) or sequential HTTP fallback
    const pageCache = new Map<string, PageFetchResult>()
    const uniqueUrls = [...new Set(Array.from(urlMap.values()).map(m => m.url))]

    console.log(`[Engine v${ENGINE_VERSION}] Fetching ${uniqueUrls.length} unique URLs...`)
    let fetchSuccessCount = 0
    let fetchFailCount = 0

    const useFirecrawl = isFirecrawlAvailable() && !config.forceRefreshPages

    if (useFirecrawl) {
      // ── Firecrawl split-fetch: standard (batch) + JS-heavy (individual) + IP:port (HTTP only) ──
      // IP:port URLs (SCPIWEB self-hosted) can't be resolved by Firecrawl cloud — skip to HTTP fallback
      const isIpPortUrl = (u: string): boolean => {
        try { const p = new URL(u); return /^\d+\.\d+\.\d+\.\d+$/.test(p.hostname) && !!p.port } catch { return false }
      }
      const ipPortUrls = uniqueUrls.filter(u => isIpPortUrl(u))
      const firecrawlUrls = uniqueUrls.filter(u => !isIpPortUrl(u))
      const standardUrls = firecrawlUrls.filter(u => !isJsHeavyUrl(u))
      const jsHeavyUrls = firecrawlUrls.filter(u => isJsHeavyUrl(u))
      console.log(`[Engine v${ENGINE_VERSION}] URL classification: ${standardUrls.length} standard, ${jsHeavyUrls.length} JS-heavy, ${ipPortUrls.length} IP:port (HTTP-only)`)

      // A. Batch fetch standard URLs
      if (standardUrls.length > 0) {
        await updateProgress(supabase, analysisId, {
          pct: 5, step: `Buscando ${standardUrls.length} paginas via Firecrawl batch...`, total: totalCriteria, completed: 0, errors: 0
        })

        console.log(`[Engine] Using Firecrawl batch for ${standardUrls.length} standard URLs`)
        const firecrawlResults = await fetchPagesWithFirecrawl(standardUrls)
        creditsBreakdown.batch = standardUrls.length
        firecrawlCreditsUsed += standardUrls.length

        if (firecrawlResults.size > 0) {
          for (const [url, result] of firecrawlResults) {
            pageCache.set(url, result)
            if (result.status === 200 && !result.error) {
              fetchSuccessCount++
            } else {
              fetchFailCount++
            }

            // Cache in DB
            if (result.html && result.status === 200) {
              try {
                await supabase.from('cached_pages').upsert({
                  municipality_id: config.municipalityId,
                  url,
                  content_hash: hashContent(result.html),
                  html_snapshot: result.html.substring(0, 500000),
                  cached_at: new Date().toISOString(),
                  structured_data: result.structuredData || null,
                }, { onConflict: 'municipality_id,url' })
              } catch { /* ignore cache errors */ }
            }
          }
          console.log(`[Engine] Firecrawl batch: ${fetchSuccessCount} OK, ${fetchFailCount} failed`)
        }
      }

      // B. Individual fetch JS-heavy URLs with actions (wait + scroll)
      if (jsHeavyUrls.length > 0) {
        await updateProgress(supabase, analysisId, {
          pct: 15, step: `Buscando ${jsHeavyUrls.length} paginas JS-heavy individualmente...`, total: totalCriteria, completed: 0, errors: 0
        })

        console.log(`[Engine] Fetching ${jsHeavyUrls.length} JS-heavy URLs individually with actions...`)
        for (const url of jsHeavyUrls) {
          const result = await fetchJsHeavyPage(url)
          firecrawlCreditsUsed += 1
          creditsBreakdown.js_heavy += 1
          pageCache.set(url, result)
          if (result.status === 200 && !result.error) {
            fetchSuccessCount++
          } else {
            fetchFailCount++
            console.warn(`[Engine] JS-heavy fetch: ${url} → status=${result.status}, error=${result.error || 'empty'}`)
          }
          // Cache in DB (same pattern as batch results)
          if (result.html && result.status === 200) {
            try {
              await supabase.from('cached_pages').upsert({
                municipality_id: config.municipalityId,
                url,
                content_hash: hashContent(result.html),
                html_snapshot: result.html.substring(0, 500000),
                cached_at: new Date().toISOString(),
                structured_data: result.structuredData || null,
              }, { onConflict: 'municipality_id,url' })
            } catch { /* ignore cache errors */ }
          }
          await sleep(1000) // Rate limit: 1s between individual calls
        }
      }

      // C. IP:port URLs go straight to HTTP (Firecrawl can't resolve private IPs)
      if (ipPortUrls.length > 0) {
        console.log(`[Engine] Fetching ${ipPortUrls.length} IP:port URLs via HTTP (Firecrawl can't resolve)`)
        for (const url of ipPortUrls) {
          const result = await fetchPageWithFallback(url)
          pageCache.set(url, result)
          creditsBreakdown.http_fallback += 1
          if (result.status === 200 && !result.error) fetchSuccessCount++
          else fetchFailCount++
          await sleep(DELAY_BETWEEN_FETCHES_MS)
        }
      }

      // E. HTTP fallback for ALL missed URLs (both standard and JS-heavy)
      const missingUrls = uniqueUrls.filter(u => !pageCache.has(u) || (pageCache.get(u)!.status === 0))
      if (missingUrls.length > 0) {
        console.log(`[Engine] ${missingUrls.length} URLs missed by Firecrawl — fetching via HTTP fallback`)
        for (const url of missingUrls) {
          const result = await fetchPageWithFallback(url)
          pageCache.set(url, result)
          creditsBreakdown.http_fallback += 1
          if (result.status === 200 && !result.error) fetchSuccessCount++
          else fetchFailCount++
          await sleep(DELAY_BETWEEN_FETCHES_MS)
        }
      }

      // F. Credit logging
      firecrawlCreditsUsed = creditsBreakdown.batch + creditsBreakdown.js_heavy
      console.log(`[Engine] Firecrawl credits: ~${firecrawlCreditsUsed} (batch: ${creditsBreakdown.batch}, JS-heavy: ${creditsBreakdown.js_heavy}, HTTP fallback: ${creditsBreakdown.http_fallback})`)
      if (firecrawlCreditsUsed > FIRECRAWL_CREDIT_WARNING_THRESHOLD) {
        console.warn(`[Engine] WARNING: Firecrawl credit usage (${firecrawlCreditsUsed}) exceeds threshold (${FIRECRAWL_CREDIT_WARNING_THRESHOLD})`)
      }
    } else {
      // ── Sequential HTTP fallback (Firecrawl not configured) ──
      console.log(`[Engine] Using HTTP fetch (Firecrawl: not configured${config.forceRefreshPages ? ', forceRefresh=true' : ''})`)

      for (let i = 0; i < uniqueUrls.length; i++) {
        const url = uniqueUrls[i]
        const pct = 5 + Math.round((i / uniqueUrls.length) * 30)
        await updateProgress(supabase, analysisId, {
          pct, step: `Buscando pagina ${i + 1}/${uniqueUrls.length}...`, total: totalCriteria, completed: 0, errors: 0
        })

        // Try cached page first
        let result: PageFetchResult | null = null
        if (!config.forceRefreshPages) {
          result = await loadCachedPage(supabase, config.municipalityId, url, 24)
        }
        if (!result) {
          result = await fetchPageWithFallback(url)
        }
        pageCache.set(url, result)

        if (result.status === 200 && !result.error) {
          fetchSuccessCount++
        } else {
          fetchFailCount++
          console.warn(`[Engine] Fetch FAILED: ${url} → status=${result.status}, error=${result.error || 'HTTP ' + result.status}`)
        }

        // Cache in DB
        if (result.html && result.status === 200) {
          try {
            await supabase.from('cached_pages').upsert({
              municipality_id: config.municipalityId,
              url,
              content_hash: hashContent(result.html),
              html_snapshot: result.html.substring(0, 500000),
              cached_at: new Date().toISOString(),
              structured_data: result.structuredData || null,
            }, { onConflict: 'municipality_id,url' })
          } catch { /* ignore cache errors */ }
        }

        if (i < uniqueUrls.length - 1) {
          await sleep(DELAY_BETWEEN_FETCHES_MS)
        }
      }
    }

    console.log(`[Engine] Fetch complete: ${fetchSuccessCount} OK, ${fetchFailCount} failed out of ${uniqueUrls.length} URLs`)

    // 7. Analyze each criterion
    const criteriaResults: CriterionAnalysisResult[] = []
    const criteriaWithWeights: Array<{
      code: string; classification: string; criterionWeight: number;
      dimension: string; dimensionWeight: number; score: number; status: string
    }> = []
    let completed = 0
    let errors = 0

    for (const criterion of scopedCriteria) {
      completed++
      const pct = 35 + Math.round((completed / totalCriteria) * 55)
      await updateProgress(supabase, analysisId, {
        pct, step: `Criterio ${criterion.code}...`, total: totalCriteria, completed, errors, currentCriterion: criterion.code
      })

      try {
        const result = await analyzeCriterion(criterion, urlMap, pageCache, config, municipality.portal_url)
        if (result.aiTokensInput) totalTokensInput += result.aiTokensInput
        if (result.aiTokensOutput) totalTokensOutput += result.aiTokensOutput
        criteriaResults.push(result)

        console.log(`[Engine] ${criterion.code}: status=${result.status}, score=${(result.score * 100).toFixed(0)}%, url=${result.sourceUrl || 'none'}`)

        // Store result in DB (with error checking and retry)
        let storedResult: { id: string } | null = null
        const insertPayload = {
          analysis_id: analysisId,
          criterion_code: criterion.code,
          status: result.status,
          score: result.score,
          source_url: result.sourceUrl,
          found_via: result.foundVia,
          page_content_hash: result.pageContentHash,
          pdf_url: result.pdfUrl || null,
          pdf_analysis_summary: result.pdfAnalysisSummary || null,
          evidence_notes: result.evidenceNotes,
          recommendation: result.recommendation,
          parecer: result.parecer || null,
        }

        const { data: insertData, error: insertError } = await supabase
          .from('analysis_criteria_results')
          .insert(insertPayload)
          .select('id')
          .single()

        if (insertError) {
          console.error(`[Engine] DB INSERT FAILED for ${criterion.code}:`, insertError.message, insertError.details, insertError.hint)
          // If the error is about a missing column (e.g., parecer not yet migrated), retry without it
          if (insertError.message?.includes('parecer')) {
            const { parecer: _dropped, ...payloadWithoutParecer } = insertPayload
            const { data: retryData, error: retryError } = await supabase
              .from('analysis_criteria_results')
              .insert(payloadWithoutParecer)
              .select('id')
              .single()
            if (retryError) {
              console.error(`[Engine] DB INSERT RETRY (no parecer) FAILED for ${criterion.code}:`, retryError.message)
              errors++
            } else {
              storedResult = retryData
              console.log(`[Engine] DB INSERT OK (without parecer) for ${criterion.code}`)
            }
          } else {
            // Retry once after 500ms for other errors
            await sleep(500)
            const { data: retryData, error: retryError } = await supabase
              .from('analysis_criteria_results')
              .insert(insertPayload)
              .select('id')
              .single()
            if (retryError) {
              console.error(`[Engine] DB INSERT RETRY FAILED for ${criterion.code}:`, retryError.message)
              errors++
            } else {
              storedResult = retryData
              console.log(`[Engine] DB INSERT RETRY OK for ${criterion.code}`)
            }
          }
        } else {
          storedResult = insertData
        }

        // Store verification scores
        if (storedResult && result.verificationScores.length > 0) {
          const { error: vsError } = await supabase.from('analysis_verification_scores').insert(
            result.verificationScores.map(v => ({
              criteria_result_id: storedResult!.id,
              item_name: v.itemName,
              item_weight: v.itemWeight,
              score: v.score,
              weighted_score: v.weightedScore,
              evidence: v.evidence,
            }))
          )
          if (vsError) {
            console.error(`[Engine] Verification scores INSERT FAILED for ${criterion.code}:`, vsError.message)
          }
        }

        criteriaWithWeights.push({
          code: criterion.code,
          classification: criterion.classification,
          criterionWeight: criterion.criterion_weight,
          dimension: criterion.dimension,
          dimensionWeight: criterion.dimension_weight,
          score: result.score,
          status: result.status,
        })
      } catch (err) {
        errors++
        console.error(`[Engine] EXCEPTION analyzing ${criterion.code}:`, err)
        criteriaResults.push({
          criterionCode: criterion.code, status: 'erro', score: 0,
          sourceUrl: null, foundVia: 'dictionary', verificationScores: [],
          evidenceNotes: `Erro: ${err instanceof Error ? err.message : 'desconhecido'}`,
          recommendation: '', error: String(err),
        })
        criteriaWithWeights.push({
          code: criterion.code, classification: criterion.classification,
          criterionWeight: criterion.criterion_weight, dimension: criterion.dimension,
          dimensionWeight: criterion.dimension_weight, score: 0, status: 'erro',
        })
      }
    }

    // Cost warning for high token usage
    if (totalTokensInput > 500_000) {
      console.warn(`[Engine] High token usage: ${totalTokensInput} input tokens ($${(totalTokensInput * 0.00000025).toFixed(4)})`)
    }

    // 8. Calculate final scores
    await updateProgress(supabase, analysisId, {
      pct: 92, step: 'Calculando pontuacao final...', total: totalCriteria, completed, errors
    })

    const finalResult = compileFinalResult(criteriaResults, criteriaWithWeights, startTime, totalTokensInput, totalTokensOutput)

    // 9. Update analysis record
    const { error: updateError } = await supabase.from('analyses').update({
      status: 'completed',
      overall_score: finalResult.overallScore,
      seal: finalResult.seal,
      essential_met: finalResult.essentialMet,
      essential_total: finalResult.essentialTotal,
      mandatory_met: finalResult.mandatoryMet,
      recommended_met: finalResult.recommendedMet,
      criteria_analyzed: finalResult.criteriaAnalyzed,
      criteria_applicable: finalResult.criteriaApplicable,
      dimension_scores: finalResult.dimensionScores,
      duration_seconds: finalResult.durationSeconds,
      tokens_input: finalResult.tokensInput,
      tokens_output: finalResult.tokensOutput,
      estimated_cost_usd: finalResult.estimatedCostUsd,
      engine_version: ENGINE_VERSION,
      firecrawl_credits_used: firecrawlCreditsUsed,
      firecrawl_credits_breakdown: creditsBreakdown,
      completed_at: new Date().toISOString(),
      progress: { pct: 100, step: 'Concluido!', total: totalCriteria, completed, errors },
    }).eq('id', analysisId)

    if (updateError) {
      console.error(`[Engine] FAILED to update analysis record: ${updateError.message}`, updateError)
    }

    // 10. Update municipality score
    await supabase.from('municipalities').update({
      current_score: finalResult.overallScore,
      current_seal: finalResult.seal,
      last_analysis_id: analysisId,
      last_analysis_at: new Date().toISOString(),
    }).eq('id', config.municipalityId)

    // 11. Kanban fix cards — dedup logic
    // Preserve cards in in_progress/fixed/verified (collaborative work).
    // Delete old "pending" cards and recreate from this analysis only.
    await updateProgress(supabase, analysisId, {
      pct: 96, step: 'Atualizando quadro de correcoes...', total: totalCriteria, completed, errors
    })

    const failedResults = criteriaResults.filter(r =>
      r.status === 'nao_conforme' || r.status === 'nao_encontrado' || r.status === 'revisao_pendente'
    )

    const criteriaCodeToId = new Map(scopedCriteria.map(c => [c.code, c.id]))
    const failedCriteriaIds = failedResults
      .map(r => criteriaCodeToId.get(r.criterionCode))
      .filter((id): id is string => !!id)

    const { data: existingCards } = await supabase
      .from('criteria_fix_cards')
      .select('id, criteria_id, status')
      .eq('municipality_id', config.municipalityId)

    const existingFixCards = existingCards || []

    const activeCardCriteriaIds = new Set(
      existingFixCards
        .filter(c => c.status === 'in_progress' || c.status === 'fixed' || c.status === 'verified')
        .map(c => c.criteria_id)
    )

    const pendingCardIds = existingFixCards.filter(c => c.status === 'pending').map(c => c.id)
    if (pendingCardIds.length > 0) {
      for (let i = 0; i < pendingCardIds.length; i += 200) {
        const batch = pendingCardIds.slice(i, i + 200)
        await supabase.from('criteria_fix_cards').delete().in('id', batch)
      }
    }

    const newFailedIds = failedCriteriaIds.filter(id => !activeCardCriteriaIds.has(id))

    if (newFailedIds.length > 0) {
      const notesMap = new Map(
        failedResults.map(r => [criteriaCodeToId.get(r.criterionCode), r.evidenceNotes])
      )
      const fixCards = newFailedIds.map(cid => ({
        analysis_id: analysisId,
        criteria_id: cid,
        municipality_id: config.municipalityId,
        status: 'pending' as const,
        notes: notesMap.get(cid) || null,
      }))

      for (let i = 0; i < fixCards.length; i += 200) {
        await supabase.from('criteria_fix_cards').insert(fixCards.slice(i, i + 200))
      }
    }

    console.log(`[Engine] Fix cards: deleted ${pendingCardIds.length} old pending, preserved ${activeCardCriteriaIds.size} active, created ${newFailedIds.length} new`)

    console.log(`[Engine] Analysis ${analysisId} completed: score=${finalResult.overallScore}, seal=${finalResult.seal}, duration=${finalResult.durationSeconds}s, criteria=${finalResult.criteriaAnalyzed}, errors=${errors}`)

    // 12. Notify user who triggered the analysis
    const { data: analysisRecord } = await supabase
      .from('analyses').select('triggered_by').eq('id', analysisId).single()

    if (analysisRecord?.triggered_by) {
      await createNotification(supabase, {
        userId: analysisRecord.triggered_by,
        type: 'analysis_completed',
        title: 'Análise concluída',
        body: `Score: ${finalResult.overallScore.toFixed(1)}% — Selo: ${finalResult.seal}`,
        metadata: { municipality_id: config.municipalityId, analysis_id: analysisId },
        link: `/dashboard/municipalities/${config.municipalityId}/analysis/${analysisId}`,
      })
    }

  } catch (err) {
    const duration = Math.round((Date.now() - startTime) / 1000)
    console.error(`[Engine] Analysis ${analysisId} FATAL ERROR after ${duration}s:`, err)
    console.error(`[Engine] Error stack:`, err instanceof Error ? err.stack : 'no stack')
    await supabase.from('analyses').update({
      status: 'failed',
      error_message: err instanceof Error ? err.message : 'Erro desconhecido',
      completed_at: new Date().toISOString(),
      duration_seconds: duration,
    }).eq('id', analysisId)

    // Notify user of failure
    const { data: failedAnalysis } = await supabase
      .from('analyses').select('triggered_by').eq('id', analysisId).single()

    if (failedAnalysis?.triggered_by) {
      await createNotification(supabase, {
        userId: failedAnalysis.triggered_by,
        type: 'analysis_failed',
        title: 'Análise falhou',
        body: err instanceof Error ? err.message : 'Erro desconhecido',
        metadata: { municipality_id: config.municipalityId, analysis_id: analysisId },
        link: `/dashboard/municipalities/${config.municipalityId}`,
      })
    }
  }
}

// ── Analyze Single Criterion ─────────────────────────

const AUTO_PASS_CODES = new Set(['1.1', '1.2', '1.3', '1.4'])

async function analyzeCriterion(
  criterion: PNTPCriterion,
  urlMap: Map<string, UrlMapping>,
  pageCache: Map<string, Awaited<ReturnType<typeof fetchPageWithFallback>>>,
  config: AnalysisConfig,
  portalUrl?: string
): Promise<CriterionAnalysisResult> {
  // Auto-pass criteria 1.1-1.4: site/portal existence confirmed by user-provided URL
  if (AUTO_PASS_CODES.has(criterion.code)) {
    const mapping = urlMap.get(criterion.code)
    const sourceUrl = mapping?.url || portalUrl || null
    const items = criterion.verification_items || { availability: 1.0 }
    const verificationScores = Object.entries(items).map(([name, weight]) => ({
      itemName: name as 'availability' | 'recency' | 'historical_series' | 'downloadable_format' | 'search_filter',
      itemWeight: weight,
      score: 1,
      weightedScore: weight,
      evidence: 'Auto-aprovado: criterio verificado pela existencia da URL do portal',
    }))
    return {
      criterionCode: criterion.code, status: 'conforme', score: 1,
      sourceUrl, foundVia: 'dictionary', verificationScores,
      evidenceNotes: 'Auto-aprovado: URL do portal fornecida pelo usuario',
      recommendation: 'Criterio atendido.',
      parecer: 'Em conformidade.',
    }
  }

  const mapping = urlMap.get(criterion.code)

  // No URL mapped
  if (!mapping) {
    return {
      criterionCode: criterion.code, status: 'nao_encontrado', score: 0,
      sourceUrl: null, foundVia: 'dictionary', verificationScores: [],
      evidenceNotes: 'Nenhuma URL mapeada para este criterio',
      recommendation: 'Mapear a URL correspondente no Dicionario de URLs',
      parecer: 'Nenhuma URL mapeada para este criterio. Mapear a URL correspondente no Dicionario de URLs.',
    }
  }

  // Get cached page
  const fetchResult = pageCache.get(mapping.url)
  if (!fetchResult) {
    return {
      criterionCode: criterion.code, status: 'erro', score: 0,
      sourceUrl: mapping.url, foundVia: 'dictionary', verificationScores: [],
      evidenceNotes: 'Pagina nao foi buscada',
      recommendation: 'Verificar URL e tentar novamente',
    }
  }

  // Score verification items — AI-first with revisao_pendente fallback
  const useAI = config.includeAiAnalysis
  const verification = await scoreVerificationItems(
    fetchResult, criterion.code, criterion.description, criterion.verification_items, useAI, criterion.orientacao_verificacao
  )
  const verificationScores = verification.results
  let parecer = verification.parecer
  let score = calculateCriterionScore(verificationScores)
  let aiTokensInput = verification.aiTokensInput
  let aiTokensOutput = verification.aiTokensOutput
  let pdfAnalysisSummary: string | undefined

  // Extra AI analysis for PDF criteria (separate from verification)
  if (criterion.requires_pdf && config.includeAiAnalysis && fetchResult.html) {
    const aiResult = await analyzeWithAI(
      fetchResult.html.replace(/<[^>]+>/g, ' ').substring(0, 8000),
      criterion.code,
      criterion.description,
      true
    )
    pdfAnalysisSummary = aiResult.summary
    aiTokensInput += aiResult.tokensInput
    aiTokensOutput += aiResult.tokensOutput

    // AI can boost availability if regex was used and AI confirms
    if (aiResult.isCompliant && aiResult.confidence >= 0.7) {
      const availIdx = verificationScores.findIndex(v => v.itemName === 'availability')
      if (availIdx >= 0 && verificationScores[availIdx].score === 0) {
        verificationScores[availIdx].score = 1
        verificationScores[availIdx].weightedScore = verificationScores[availIdx].itemWeight
        verificationScores[availIdx].evidence = `IA confirmou: ${aiResult.summary}`
        score = calculateCriterionScore(verificationScores)
      }
    }
  }

  const status = determineCriterionStatus(verificationScores, true)
  const recommendation = generateRecommendation(criterion, status, verificationScores)

  return {
    criterionCode: criterion.code, status, score,
    sourceUrl: mapping.url, foundVia: 'dictionary',
    verificationScores,
    evidenceNotes: verificationScores.map(v => `${v.itemName}: ${v.evidence}`).join(' | '),
    recommendation,
    parecer,
    pdfUrl: criterion.requires_pdf ? mapping.url : undefined,
    pdfAnalysisSummary,
    pageContentHash: fetchResult.html ? hashContent(fetchResult.html) : undefined,
    aiTokensInput: aiTokensInput > 0 ? aiTokensInput : undefined,
    aiTokensOutput: aiTokensOutput > 0 ? aiTokensOutput : undefined,
  }
}

// ── Helpers ──────────────────────────────────────────

function filterApplicableCriteria(criteria: PNTPCriterion[], entityType: string): PNTPCriterion[] {
  return criteria.filter(c => {
    const applies = c.applies_to || ['all']
    return applies.includes('all') || applies.includes(entityType)
  })
}

function filterByScope(criteria: PNTPCriterion[], scope: string): PNTPCriterion[] {
  if (scope === 'essential') return criteria.filter(c => c.classification === 'essential')
  if (scope === 'essential_mandatory') return criteria.filter(c => c.classification !== 'recommended')
  return criteria
}

function groupByUrl(criteria: PNTPCriterion[], urlMap: Map<string, UrlMapping>): Map<string, PNTPCriterion[]> {
  const groups = new Map<string, PNTPCriterion[]>()
  for (const c of criteria) {
    const mapping = urlMap.get(c.code)
    const key = mapping?.url || '__unmapped__'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(c)
  }
  return groups
}

function generateRecommendation(_criterion: PNTPCriterion, status: string, scores: Array<{itemName: string; score: number}>): string {
  if (status === 'conforme') return 'Criterio atendido.'
  const failed = scores.filter(s => s.score === 0).map(s => s.itemName)
  const tips: Record<string, string> = {
    availability: 'Verificar se a pagina contem o conteudo exigido',
    recency: 'Atualizar dados para o ano corrente',
    historical_series: 'Disponibilizar dados de anos anteriores',
    downloadable_format: 'Adicionar opcao de download (PDF/CSV/XLS)',
    search_filter: 'Adicionar filtro ou campo de busca',
  }
  return failed.map(f => tips[f] || f).join('; ')
}

async function updateProgress(supabase: SupabaseClient, analysisId: string, progress: AnalysisProgress) {
  try {
    const { error } = await supabase.from('analyses').update({ progress }).eq('id', analysisId)
    if (error) console.error(`[Engine] Progress update failed:`, error.message)
  } catch (err) {
    console.error(`[Engine] Progress update exception:`, err)
  }
}

async function loadCachedPage(
  supabase: SupabaseClient,
  municipalityId: string,
  url: string,
  maxAgeHours: number = 24
): Promise<PageFetchResult | null> {
  try {
    const { data, error } = await supabase
      .from('cached_pages')
      .select('html_snapshot, cached_at, structured_data')
      .eq('municipality_id', municipalityId)
      .eq('url', url)
      .single()

    if (error || !data?.html_snapshot) return null

    const cachedAt = new Date(data.cached_at)
    const ageHours = (Date.now() - cachedAt.getTime()) / (1000 * 60 * 60)
    if (ageHours > maxAgeHours) {
      console.log(`[Engine] Cache stale for ${url} (${ageHours.toFixed(1)}h > ${maxAgeHours}h)`)
      return null
    }

    console.log(`[Engine] Using cached page for ${url} (${ageHours.toFixed(1)}h old, ${data.html_snapshot.length} chars)`)
    return {
      url,
      status: 200,
      html: data.html_snapshot,
      contentLength: data.html_snapshot.length,
      fetchedAt: data.cached_at,
      structuredData: data.structured_data ?? undefined,
    }
  } catch {
    return null
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
