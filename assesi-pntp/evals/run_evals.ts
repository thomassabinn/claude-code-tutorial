#!/usr/bin/env tsx

/**
 * PNTP Engine Eval Runner
 *
 * Usage:
 *   npx tsx evals/run_evals.ts                  # Trigger new analysis + compare
 *   npx tsx evals/run_evals.ts --skip-analysis  # Reuse latest results
 *   npx tsx evals/run_evals.ts --baseline       # Save as baseline
 *   npx tsx evals/run_evals.ts --compare        # Compare against saved baseline
 *   npx tsx evals/run_evals.ts --municipality <id>
 */

import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { getSupabase, getEnv } from './lib/supabase.js'
import {
  compareResults,
  compareReports,
  type GroundTruth,
  type GroundTruthMunicipality,
  type ActualResults,
} from './lib/comparator.js'
import {
  buildReport,
  saveReport,
  loadBaseline,
  printConsoleReport,
  printCrossMunicipalityReport,
} from './lib/reporter.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

// ─── CLI Args ───────────────────────────────────────────
const args = process.argv.slice(2)
const skipAnalysis = args.includes('--skip-analysis')
const baselineMode = args.includes('--baseline')
const compareMode = args.includes('--compare')
const muniIdx = args.indexOf('--municipality')
const filterMunicipalityId = muniIdx !== -1 ? args[muniIdx + 1] : null
const nameIdx = args.indexOf('--name')
const filterName = nameIdx !== -1 ? args[nameIdx + 1]?.toLowerCase() : null

// ─── Load Ground Truth ──────────────────────────────────
const gtPath = resolve(__dirname, 'ground_truth.json')
const groundTruth: GroundTruth = JSON.parse(readFileSync(gtPath, 'utf-8'))

console.log(`\nPNTP Eval Runner`)
console.log(`Ground truth v${groundTruth.version} — ${groundTruth.municipalities.length} municipality(ies)`)
console.log(`Mode: ${skipAnalysis ? '--skip-analysis' : 'fresh analysis'}`)
if (filterMunicipalityId) console.log(`Filter: ${filterMunicipalityId}`)

// ─── Supabase + Env ─────────────────────────────────────
const supabase = getSupabase()
const env = getEnv()

// Inject env vars for engine modules that read process.env
for (const [key, value] of Object.entries(env)) {
  if (!process.env[key]) process.env[key] = value
}

// ─── Resolve municipality IDs from Supabase ─────────────
async function resolveMunicipalityIds(municipalities: GroundTruthMunicipality[]): Promise<void> {
  for (const m of municipalities) {
    if (m.id !== 'LOOKUP_BY_PORTAL') continue

    const { data, error } = await supabase
      .from('municipalities')
      .select('id')
      .eq('portal_url', m.portalUrl)
      .limit(1)
      .single()

    if (error || !data) {
      throw new Error(`Municipality not found in DB for portal ${m.portalUrl}: ${error?.message}`)
    }

    console.log(`  Resolved ${m.name} → ${data.id}`)
    m.id = data.id
  }
}

// ─── Analysis Trigger (direct engine import) ────────────
async function triggerAnalysis(municipality: GroundTruthMunicipality): Promise<string> {
  console.log(`\n  Triggering analysis for ${municipality.name}...`)

  // Dynamic import to avoid loading engine modules when using --skip-analysis
  const { runAnalysis } = await import('../src/lib/analysis/engine.js')

  // Insert analysis record
  const { data, error } = await supabase
    .from('analyses')
    .insert({
      municipality_id: municipality.id,
      status: 'running',
      engine_version: '3.0.0',
      progress: { pct: 0, step: 'Eval run...', total: 0, completed: 0, errors: 0 },
    })
    .select('id')
    .single()

  if (error || !data) {
    throw new Error(`Failed to create analysis record: ${error?.message}`)
  }

  const analysisId = data.id
  console.log(`  Analysis ID: ${analysisId}`)

  const config = {
    municipalityId: municipality.id,
    includeAiAnalysis: true,
    criteriaScope: 'all' as const,
    includeScreenshots: false,
  }

  // Run engine directly (awaits completion, typically ~3 min)
  const startTime = Date.now()
  await runAnalysis(supabase, analysisId, config)
  const elapsed = Math.round((Date.now() - startTime) / 1000)
  console.log(`  Analysis completed in ${elapsed}s`)

  return analysisId
}

// ─── Get Latest Analysis ────────────────────────────────
async function getLatestAnalysisId(municipalityId: string): Promise<string> {
  const { data, error } = await supabase
    .from('analyses')
    .select('id, overall_score, seal, completed_at')
    .eq('municipality_id', municipalityId)
    .eq('status', 'completed')
    .order('completed_at', { ascending: false })
    .limit(1)
    .single()

  if (error || !data) {
    throw new Error(`No completed analysis found for municipality ${municipalityId}: ${error?.message}`)
  }

  console.log(`  Using existing analysis: ${data.id} (score: ${data.overall_score}, seal: ${data.seal}, completed: ${data.completed_at})`)
  return data.id
}

// ─── Fetch Results ──────────────────────────────────────
async function fetchResults(analysisId: string): Promise<ActualResults> {
  // 1. Analysis summary
  const { data: analysis, error: aErr } = await supabase
    .from('analyses')
    .select('id, overall_score, seal, dimension_scores, duration_seconds, tokens_input, tokens_output, estimated_cost_usd, engine_version')
    .eq('id', analysisId)
    .single()

  if (aErr || !analysis) {
    throw new Error(`Failed to fetch analysis ${analysisId}: ${aErr?.message}`)
  }

  // Debug: log raw DB values
  console.log(`  [DEBUG] DB raw: overall_score=${analysis.overall_score}, seal=${analysis.seal}, status=${(analysis as any).status}`)
  console.log(`  [DEBUG] DB dimension_scores keys: ${analysis.dimension_scores ? Object.keys(analysis.dimension_scores).join(', ') : 'null'}`)

  // 2. Criteria results
  const { data: criteria, error: cErr } = await supabase
    .from('analysis_criteria_results')
    .select('criterion_code, status, score, source_url, found_via, evidence_notes')
    .eq('analysis_id', analysisId)
    .order('criterion_code')

  if (cErr) {
    throw new Error(`Failed to fetch criteria results: ${cErr.message}`)
  }

  return {
    analysis: {
      id: analysis.id,
      overallScore: analysis.overall_score ?? 0,
      seal: analysis.seal ?? 'inexistente',
      dimensionScores: analysis.dimension_scores ?? {},
      durationSeconds: analysis.duration_seconds ?? 0,
      tokensInput: analysis.tokens_input ?? 0,
      tokensOutput: analysis.tokens_output ?? 0,
      estimatedCostUsd: analysis.estimated_cost_usd ?? 0,
      engineVersion: analysis.engine_version ?? 'unknown',
    },
    criteria: (criteria ?? []).map(c => ({
      criterionCode: c.criterion_code,
      status: c.status,
      score: c.score,
      sourceUrl: c.source_url,
      foundVia: c.found_via,
      evidenceNotes: c.evidence_notes,
    })),
  }
}

// ─── Main ───────────────────────────────────────────────
async function main() {
  const startTime = Date.now()

  let municipalities = groundTruth.municipalities

  // Resolve placeholder IDs from Supabase
  await resolveMunicipalityIds(municipalities)

  if (filterMunicipalityId) {
    municipalities = municipalities.filter(m => m.id === filterMunicipalityId)
    if (municipalities.length === 0) {
      console.error(`Municipality ${filterMunicipalityId} not found in ground truth`)
      process.exit(1)
    }
  } else if (filterName) {
    municipalities = municipalities.filter(m => m.name.toLowerCase().includes(filterName))
    if (municipalities.length === 0) {
      console.error(`No municipality matching "${filterName}" in ground truth`)
      process.exit(1)
    }
  }

  const comparisons = []

  for (const municipality of municipalities) {
    console.log(`\nProcessing: ${municipality.name} (${municipality.id})`)

    let analysisId: string
    if (skipAnalysis) {
      analysisId = await getLatestAnalysisId(municipality.id)
    } else {
      analysisId = await triggerAnalysis(municipality)
    }

    const actual = await fetchResults(analysisId)
    const comparison = compareResults(actual, municipality)
    comparisons.push(comparison)
  }

  // Build and save report
  const engineVersion = comparisons[0]?.analysisId
    ? (await supabase.from('analyses').select('engine_version').eq('id', comparisons[0].analysisId).single()).data?.engine_version ?? '?.?.?'
    : '?.?.?'

  const report = buildReport(comparisons, {
    engineVersion,
    groundTruthVersion: groundTruth.version,
    skipAnalysis,
    startTime,
  })

  saveReport(report, baselineMode)

  // Compare against baseline if requested
  let regression = undefined
  if (compareMode) {
    const baseline = loadBaseline()
    if (baseline && baseline.municipalities.length > 0 && comparisons.length > 0) {
      regression = compareReports(comparisons[0], baseline.municipalities[0])
      if (regression.regressed.length > 0) {
        console.error('\n*** REGRESSIONS DETECTED ***')
      }
    } else {
      console.warn('No baseline found for comparison. Run with --baseline first.')
    }
  }

  printConsoleReport(report, regression)

  // Cross-municipality dimension comparison (pattern detection)
  if (comparisons.length > 1) {
    printCrossMunicipalityReport(comparisons)
  }
}

main().catch(err => {
  console.error('\nEval runner failed:', err.message)
  process.exit(1)
})
