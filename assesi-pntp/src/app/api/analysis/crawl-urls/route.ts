// ============================================
// API Route: POST /api/analysis/crawl-urls
// ============================================
// Crawls a portal de transparência and extracts all links,
// then matches them to PNTP criteria by keyword analysis.
// Returns suggested URL mappings for user review.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { crawlPortal, suggestMappings } from '@/lib/analysis/crawler'

export const maxDuration = 120

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const { municipalityId, portalUrl } = await req.json()
    if (!municipalityId || !portalUrl) {
      return NextResponse.json({ error: 'municipalityId e portalUrl são obrigatórios' }, { status: 400 })
    }

    // 1. Crawl portal and extract links
    const { links, error: crawlError } = await crawlPortal(portalUrl)

    if (crawlError) {
      if (crawlError.includes('Timeout')) {
        return NextResponse.json({ error: 'Timeout ao acessar o portal' }, { status: 504 })
      }
      return NextResponse.json({ error: crawlError }, { status: 502 })
    }

    // 2. Load PNTP criteria
    const { data: municipality } = await supabase
      .from('municipalities')
      .select('entity_type')
      .eq('id', municipalityId)
      .single()

    const { data: criteria } = await supabase
      .from('pntp_criteria')
      .select('code, description, dimension, applies_to')
      .order('code')

    if (!criteria) {
      return NextResponse.json({ error: 'Critérios não encontrados' }, { status: 500 })
    }

    // Filter by entity type
    const entityType = municipality?.entity_type || 'executive'
    const filteredCriteria = criteria.filter(c => {
      const appliesTo = c.applies_to as string[]
      return appliesTo.includes('all') || appliesTo.includes(entityType)
    })

    // 3. Generate suggested mappings
    const suggestions = suggestMappings(links, filteredCriteria)

    return NextResponse.json({
      totalLinksFound: links.length,
      suggestions,
      allLinks: links.slice(0, 200).map(l => ({ url: l.url, text: l.text.substring(0, 80), section: l.section })),
    })

  } catch (err) {
    console.error('[Crawl URLs] Error:', err)
    const message = err instanceof Error ? err.message : 'Erro desconhecido'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
