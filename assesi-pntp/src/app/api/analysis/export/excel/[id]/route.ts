import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import ExcelJS from 'exceljs'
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

  // Fetch criteria results
  const { data: criteriaResults } = await supabase
    .from('analysis_criteria_results')
    .select('*')
    .eq('analysis_id', analysisId)
    .order('criterion_code', { ascending: true })

  // Fetch criteria definitions
  const { data: criteriaDefinitions } = await supabase
    .from('pntp_criteria')
    .select('code, description, classification, dimension, criterion_weight')

  const criteriaMap: Record<string, { description: string; classification: string; dimension: string; criterion_weight: number }> = {}
  criteriaDefinitions?.forEach((c) => {
    criteriaMap[c.code] = { description: c.description, classification: c.classification, dimension: c.dimension, criterion_weight: c.criterion_weight }
  })

  const statusLabels: Record<string, string> = {
    conforme: 'Conforme',
    nao_conforme: 'Nao Conforme',
    nao_encontrado: 'Nao Encontrado',
    nao_aplicavel: 'N/A',
    erro: 'Erro',
  }

  const classificationLabels: Record<string, string> = {
    essential: 'Essencial',
    mandatory: 'Obrigatorio',
    recommended: 'Recomendado',
  }

  const sealLabels: Record<string, string> = {
    diamante: 'Diamante', ouro: 'Ouro', prata: 'Prata', elevado: 'Elevado',
    intermediario: 'Intermediário', basico: 'Básico', inicial: 'Inicial',
    bronze: 'Bronze', inexistente: 'Inexistente',
  }

  // Build workbook
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Assesi PNTP'
  workbook.created = new Date()

  // --- Sheet 1: Resumo ---
  const summarySheet = workbook.addWorksheet('Resumo')
  summarySheet.columns = [
    { header: 'Campo', key: 'field', width: 30 },
    { header: 'Valor', key: 'value', width: 50 },
  ]

  const summaryRows = [
    { field: 'Municipio', value: municipality.name },
    { field: 'UF', value: municipality.state_code },
    { field: 'Tipo', value: municipality.entity_type === 'executive' ? 'Executivo' : 'Legislativo' },
    { field: 'Portal', value: municipality.portal_url },
    { field: 'Data da Analise', value: new Date(analysis.created_at).toLocaleDateString('pt-BR') },
    { field: 'Score Final', value: Number(analysis.overall_score || 0).toFixed(1) },
    { field: 'Selo', value: sealLabels[analysis.seal] || 'Sem Selo' },
    { field: 'Duracao (segundos)', value: String(analysis.duration_seconds || 0) },
    { field: 'Custo IA (USD)', value: analysis.estimated_cost_usd ? `$${Number(analysis.estimated_cost_usd).toFixed(4)}` : 'N/A' },
    { field: 'Criterios Analisados', value: String(criteriaResults?.length || 0) },
  ]

  summaryRows.forEach((row) => summarySheet.addRow(row))

  // Style header row
  summarySheet.getRow(1).font = { bold: true }
  summarySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF007BFF' } }
  summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }

  // --- Sheet 2: Criterios ---
  const criteriaSheet = workbook.addWorksheet('Criterios')
  criteriaSheet.columns = [
    { header: 'Codigo', key: 'code', width: 10 },
    { header: 'Descricao', key: 'description', width: 60 },
    { header: 'Dimensao', key: 'dimension', width: 30 },
    { header: 'Classificacao', key: 'classification', width: 15 },
    { header: 'Peso', key: 'weight', width: 8 },
    { header: 'Status', key: 'status', width: 18 },
    { header: 'Score (%)', key: 'score', width: 12 },
    { header: 'Disponibilidade', key: 'availability', width: 16 },
    { header: 'Atualidade', key: 'recency', width: 14 },
    { header: 'Serie Historica', key: 'historical', width: 16 },
    { header: 'Formato Download', key: 'download', width: 18 },
    { header: 'Busca/Filtro', key: 'search', width: 14 },
    { header: 'URL Fonte', key: 'url', width: 40 },
    { header: 'Evidencias', key: 'evidence', width: 50 },
    { header: 'Recomendacao', key: 'recommendation', width: 50 },
  ]

  // Style header
  criteriaSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  criteriaSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF007BFF' } }

  const statusColors: Record<string, string> = {
    conforme: 'FF008751',
    nao_conforme: 'FFDC3545',
    nao_encontrado: 'FF888888',
    erro: 'FFDC3545',
  }

  // Sort criteria numerically (fixes "10.1" before "2.1" string sort)
  const sortedResults = [...(criteriaResults || [])].sort((a, b) =>
    naturalSortCriterionCode(a.criterion_code, b.criterion_code)
  )

  sortedResults.forEach((r) => {
    const def = criteriaMap[r.criterion_code]
    const row = criteriaSheet.addRow({
      code: r.criterion_code,
      description: def?.description || '',
      dimension: def?.dimension || '',
      classification: classificationLabels[def?.classification] || def?.classification || '',
      weight: def?.criterion_weight || 1,
      status: statusLabels[r.status] || r.status,
      score: Math.round((r.score || 0) * 100),
      availability: r.availability_score > 0 ? 'Sim' : 'Nao',
      recency: r.recency_score > 0 ? 'Sim' : 'Nao',
      historical: r.historical_series_score > 0 ? 'Sim' : 'Nao',
      download: r.downloadable_format_score > 0 ? 'Sim' : 'Nao',
      search: r.search_filter_score > 0 ? 'Sim' : 'Nao',
      url: r.source_url || '',
      evidence: r.evidence_notes || '',
      recommendation: r.recommendation || '',
    })

    // Color the status cell
    const statusCell = row.getCell('status')
    const color = statusColors[r.status]
    if (color) {
      statusCell.font = { color: { argb: 'FFFFFFFF' }, bold: true }
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } }
    }
  })

  // Auto-filter
  criteriaSheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: (criteriaResults?.length || 0) + 1, column: 15 },
  }

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer()

  const safeName = municipality.name.replace(/[^a-zA-Z0-9]/g, '_')
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="PNTP_${safeName}.xlsx"`,
    },
  })
}
