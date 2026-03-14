import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { AnalysisResultsClient } from './analysis-results-client'
import { naturalSortCriterionCode } from '@/lib/sort-utils'

const sealConfig: Record<string, { label: string; emoji: string; color: string }> = {
  diamante: { label: 'Diamante', emoji: '💎', color: 'text-assesi-blue' },
  ouro: { label: 'Ouro', emoji: '🥇', color: 'text-assesi-yellow' },
  prata: { label: 'Prata', emoji: '🥈', color: 'text-gray-400' },
  elevado: { label: 'Elevado', emoji: '🏅', color: 'text-purple-400' },
  intermediario: { label: 'Intermediário', emoji: '📊', color: 'text-amber-400' },
  basico: { label: 'Básico', emoji: '📋', color: 'text-orange-400' },
  inicial: { label: 'Inicial', emoji: '🔰', color: 'text-red-400' },
  bronze: { label: 'Bronze', emoji: '🥉', color: 'text-assesi-yellow' },
  inexistente: { label: 'Inexistente', emoji: '❌', color: 'text-assesi-red' },
}

export default async function AnalysisResultsPage({
  params,
}: {
  params: Promise<{ id: string; analysisId: string }>
}) {
  const { id, analysisId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fetch analysis
  const { data: analysis, error: analysisError } = await supabase
    .from('analyses')
    .select('*')
    .eq('id', analysisId)
    .eq('municipality_id', id)
    .single()

  if (!analysis || analysisError) notFound()

  // Fetch municipality
  const { data: municipality } = await supabase
    .from('municipalities')
    .select('name, state_code, entity_type')
    .eq('id', id)
    .single()

  if (!municipality) notFound()

  // Fetch criteria results with criterion details
  const { data: criteriaResults } = await supabase
    .from('analysis_criteria_results')
    .select('*')
    .eq('analysis_id', analysisId)
    .order('criterion_code', { ascending: true })

  // Fetch all criteria definitions for dimension/classification info
  const { data: criteriaDefinitions } = await supabase
    .from('pntp_criteria')
    .select('code, description, classification, dimension, criterion_weight, dimension_weight')

  // Build a lookup map: code -> criterion definition
  const criteriaMap: Record<string, {
    description: string
    classification: string
    dimension: string
    criterion_weight: number
    dimension_weight: number
  }> = {}
  criteriaDefinitions?.forEach((c) => {
    criteriaMap[c.code] = {
      description: c.description,
      classification: c.classification,
      dimension: c.dimension,
      criterion_weight: c.criterion_weight,
      dimension_weight: c.dimension_weight,
    }
  })

  // Enrich results with criteria definitions
  const enrichedResults = (criteriaResults || []).map((r) => ({
    ...r,
    description: criteriaMap[r.criterion_code]?.description || '',
    classification: criteriaMap[r.criterion_code]?.classification || 'mandatory',
    dimension: criteriaMap[r.criterion_code]?.dimension || '',
    criterion_weight: criteriaMap[r.criterion_code]?.criterion_weight || 1,
    dimension_weight: criteriaMap[r.criterion_code]?.dimension_weight || 1,
  }))

  // Sort criteria numerically (fixes "10.1" before "2.1" string sort)
  enrichedResults.sort((a, b) => naturalSortCriterionCode(a.criterion_code, b.criterion_code))

  // Calculate dimension scores for charts
  const dimensionMap: Record<string, { totalScore: number; totalWeight: number; count: number; conforme: number; naoConforme: number }> = {}
  enrichedResults.forEach((r) => {
    if (!r.dimension) return
    if (!dimensionMap[r.dimension]) {
      dimensionMap[r.dimension] = { totalScore: 0, totalWeight: 0, count: 0, conforme: 0, naoConforme: 0 }
    }
    const d = dimensionMap[r.dimension]
    const weight = r.criterion_weight || 1
    d.totalScore += (r.score || 0) * weight
    d.totalWeight += weight
    d.count++
    if (r.status === 'conforme') d.conforme++
    else d.naoConforme++
  })

  // Insertion order is correct because enrichedResults was sorted numerically above
  const dimensionScores = Object.entries(dimensionMap).map(([name, d]) => ({
    name,
    score: d.totalWeight > 0 ? (d.totalScore / d.totalWeight) * 100 : 0,
    conforme: d.conforme,
    naoConforme: d.naoConforme,
    total: d.count,
  }))

  // Classification breakdown
  const classificationCounts = { essential: { passed: 0, failed: 0 }, mandatory: { passed: 0, failed: 0 }, recommended: { passed: 0, failed: 0 } }
  enrichedResults.forEach((r) => {
    const cls = r.classification as keyof typeof classificationCounts
    if (classificationCounts[cls]) {
      if (r.status === 'conforme') classificationCounts[cls].passed++
      else classificationCounts[cls].failed++
    }
  })

  const seal = analysis.seal ? sealConfig[analysis.seal] || sealConfig.inexistente : sealConfig.inexistente
  const durationMin = analysis.duration_seconds ? Math.floor(analysis.duration_seconds / 60) : null
  const durationSec = analysis.duration_seconds ? analysis.duration_seconds % 60 : null

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/dashboard/municipalities" className="hover:text-foreground transition-colors">Municípios</Link>
        <span>/</span>
        <Link href={`/dashboard/municipalities/${id}`} className="hover:text-foreground transition-colors">{municipality.name}</Link>
        <span>/</span>
        <span className="text-foreground">Resultado da Análise</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold font-display">Resultado da Análise</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {municipality.name} — {new Date(analysis.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/api/analysis/export/pdf/${analysisId}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-assesi-red/10 text-assesi-red hover:bg-assesi-red/20 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Exportar PDF
          </a>
          <a
            href={`/api/analysis/export/excel/${analysisId}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-assesi-green/10 text-assesi-green hover:bg-assesi-green/20 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Exportar Excel
          </a>
          <Link
            href={`/dashboard/municipalities/${id}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-accent transition-colors"
          >
            ← Voltar
          </Link>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-card rounded-xl border border-border/50 p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Score Final</p>
          <p className={`text-3xl font-bold font-display ${
            (analysis.overall_score || 0) >= 80 ? 'text-assesi-green' :
            (analysis.overall_score || 0) >= 50 ? 'text-assesi-yellow' : 'text-assesi-red'
          }`}>
            {analysis.overall_score != null ? Number(analysis.overall_score).toFixed(1) : '—'}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Selo</p>
          <p className={`text-2xl font-bold font-display ${seal.color}`}>{seal.emoji} {seal.label}</p>
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Duração</p>
          <p className="text-2xl font-bold text-foreground font-display">
            {durationMin != null ? `${durationMin}m ${durationSec}s` : '—'}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Custo IA</p>
          <p className="text-2xl font-bold text-foreground font-display">
            {analysis.estimated_cost_usd != null ? `$${Number(analysis.estimated_cost_usd).toFixed(4)}` : '—'}
          </p>
        </div>
      </div>

      {/* Classification Summary */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-card rounded-xl border border-border/50 p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Essenciais</p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-assesi-green font-display">{classificationCounts.essential.passed}</span>
            <span className="text-sm text-muted-foreground">/ {classificationCounts.essential.passed + classificationCounts.essential.failed}</span>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Obrigatórios</p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-assesi-blue font-display">{classificationCounts.mandatory.passed}</span>
            <span className="text-sm text-muted-foreground">/ {classificationCounts.mandatory.passed + classificationCounts.mandatory.failed}</span>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Recomendados</p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-assesi-yellow font-display">{classificationCounts.recommended.passed}</span>
            <span className="text-sm text-muted-foreground">/ {classificationCounts.recommended.passed + classificationCounts.recommended.failed}</span>
          </div>
        </div>
      </div>

      {/* Charts + Criteria Table (client component) */}
      <AnalysisResultsClient
        dimensionScores={dimensionScores}
        criteriaResults={enrichedResults}
        classificationCounts={[
          { label: 'Essenciais', passed: classificationCounts.essential.passed, failed: classificationCounts.essential.failed },
          { label: 'Obrigatórios', passed: classificationCounts.mandatory.passed, failed: classificationCounts.mandatory.failed },
          { label: 'Recomendados', passed: classificationCounts.recommended.passed, failed: classificationCounts.recommended.failed },
        ]}
      />
    </div>
  )
}
