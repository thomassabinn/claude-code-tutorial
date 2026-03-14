import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import ReactPDF from '@react-pdf/renderer'
import { AnalysisReportDocument } from '@/lib/reports/pdf-report'
import { naturalSortCriterionCode } from '@/lib/sort-utils'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: analysisId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
  }

  // Fetch analysis
  const { data: analysis } = await supabase
    .from('analyses')
    .select('*')
    .eq('id', analysisId)
    .single()

  if (!analysis) {
    return NextResponse.json({ error: 'Analise nao encontrada' }, { status: 404 })
  }

  // Fetch municipality
  const { data: municipality } = await supabase
    .from('municipalities')
    .select('name, state_code, entity_type, portal_url')
    .eq('id', analysis.municipality_id)
    .single()

  if (!municipality) {
    return NextResponse.json({ error: 'Municipio nao encontrado' }, { status: 404 })
  }

  // Fetch criteria results with verification scores
  const { data: criteriaResults } = await supabase
    .from('analysis_criteria_results')
    .select('*, analysis_verification_scores(*)')
    .eq('analysis_id', analysisId)
    .order('criterion_code', { ascending: true })

  // Fetch criteria definitions (including verification_items for required sub-items)
  const { data: criteriaDefinitions } = await supabase
    .from('pntp_criteria')
    .select('code, description, classification, dimension, criterion_weight, dimension_weight, verification_items')

  const criteriaMap: Record<string, {
    description: string
    classification: string
    dimension: string
    criterion_weight: number
    dimension_weight: number
    verification_items: Record<string, number>
  }> = {}
  criteriaDefinitions?.forEach((c) => {
    criteriaMap[c.code] = {
      description: c.description,
      classification: c.classification,
      dimension: c.dimension,
      criterion_weight: c.criterion_weight,
      dimension_weight: c.dimension_weight,
      verification_items: c.verification_items || {},
    }
  })

  // Enrich results with sub-items and required items
  const enrichedResults = (criteriaResults || []).map((r) => {
    const def = criteriaMap[r.criterion_code]
    const verificationRows = (r as Record<string, unknown>).analysis_verification_scores as Array<{ item_name: string; score: number; evidence: string }> | undefined
    const subItems = (verificationRows || []).map(v => ({
      name: v.item_name,
      score: v.score,
      evidence: v.evidence || '',
    }))

    const requiredItems = def?.verification_items
      ? Object.keys(def.verification_items)
      : ['availability', 'recency', 'historical_series', 'downloadable_format', 'search_filter']

    return {
      code: r.criterion_code,
      description: def?.description || '',
      classification: def?.classification || 'mandatory',
      dimension: def?.dimension || '',
      status: r.status as string,
      score: r.score as number,
      source_url: (r.source_url || '') as string,
      evidence_notes: (r.evidence_notes || '') as string,
      recommendation: (r.recommendation || '') as string,
      sub_items: subItems,
      required_items: requiredItems,
    }
  })

  // Sort criteria numerically (fixes "10.1" before "2.1" string sort)
  enrichedResults.sort((a, b) => naturalSortCriterionCode(a.code, b.code))

  // Group by dimension and calculate dimension scores
  const dimensionMap: Record<string, {
    criteria: typeof enrichedResults
    totalScore: number
    totalWeight: number
  }> = {}

  enrichedResults.forEach((r) => {
    if (!r.dimension) return
    if (!dimensionMap[r.dimension]) {
      dimensionMap[r.dimension] = { criteria: [], totalScore: 0, totalWeight: 0 }
    }
    const d = dimensionMap[r.dimension]
    d.criteria.push(r)
    const weight = criteriaMap[r.code]?.criterion_weight || 1
    d.totalScore += (r.score || 0) * weight
    d.totalWeight += weight
  })

  const dimensions = Object.entries(dimensionMap)
    .sort(([, a], [, b]) => {
      const codeA = a.criteria[0]?.code || '999'
      const codeB = b.criteria[0]?.code || '999'
      return naturalSortCriterionCode(codeA, codeB)
    })
    .map(([name, d]) => ({
      name,
      score: d.totalWeight > 0 ? (d.totalScore / d.totalWeight) * 100 : 0,
      criteria: d.criteria,
    }))

  // Count by classification
  const counts = { essential: { passed: 0, total: 0 }, mandatory: { passed: 0, total: 0 }, recommended: { passed: 0, total: 0 } }
  enrichedResults.forEach((r) => {
    const cls = r.classification as keyof typeof counts
    if (counts[cls]) {
      counts[cls].total++
      if (r.status === 'conforme') counts[cls].passed++
    }
  })

  // Get analyst name
  let analystName = 'Assesi Automatizado'
  if (analysis.triggered_by) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', analysis.triggered_by)
      .single()
    if (profile?.full_name) analystName = profile.full_name
  }

  const reportData = {
    analysisId: analysisId,
    municipalityName: municipality.name,
    stateCode: municipality.state_code,
    entityType: municipality.entity_type === 'executive' ? 'Executivo' : 'Legislativo',
    portalUrl: municipality.portal_url,
    analysisDate: new Date(analysis.created_at).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }),
    overallScore: Number(analysis.overall_score || 0),
    seal: analysis.seal || 'inexistente',
    analystName,
    durationSeconds: analysis.duration_seconds || 0,
    estimatedCost: analysis.estimated_cost_usd ? `$${Number(analysis.estimated_cost_usd).toFixed(4)}` : 'N/A',
    counts,
    dimensions,
  }

  const pdfStream = await ReactPDF.renderToStream(AnalysisReportDocument(reportData))

  const chunks: Uint8Array[] = []
  for await (const chunk of pdfStream) {
    chunks.push(typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk)
  }
  const pdfBuffer = Buffer.concat(chunks)

  const safeName = municipality.name.replace(/[^a-zA-Z0-9]/g, '_')
  return new NextResponse(pdfBuffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="Relatorio_PNTP_${safeName}.pdf"`,
    },
  })
}
