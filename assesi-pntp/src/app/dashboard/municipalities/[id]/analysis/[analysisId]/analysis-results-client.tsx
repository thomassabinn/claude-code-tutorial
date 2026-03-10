'use client'

import { useState } from 'react'
import { DimensionFailuresChart, DimensionRadarChart, CriteriaStatusChart } from '@/components/charts/dashboard-charts'

interface CriterionResult {
  id: string
  criterion_code: string
  status: string
  score: number
  evidence_notes: string
  recommendation: string
  source_url: string | null
  found_via: string
  availability_score: number
  recency_score: number
  historical_series_score: number
  downloadable_format_score: number
  search_filter_score: number
  description: string
  classification: string
  dimension: string
}

interface DimensionScoreData {
  name: string
  score: number
  conforme: number
  naoConforme: number
  total: number
}

interface ClassificationCount {
  label: string
  passed: number
  failed: number
}

const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  conforme: { label: 'Conforme', color: 'text-assesi-green', bg: 'bg-assesi-green/10' },
  nao_conforme: { label: 'Nao Conforme', color: 'text-assesi-red', bg: 'bg-assesi-red/10' },
  nao_encontrado: { label: 'Nao Encontrado', color: 'text-muted-foreground', bg: 'bg-muted/10' },
  nao_aplicavel: { label: 'N/A', color: 'text-muted-foreground', bg: 'bg-muted/10' },
  erro: { label: 'Erro', color: 'text-assesi-red', bg: 'bg-assesi-red/10' },
}

const classificationLabels: Record<string, string> = {
  essential: 'Essencial',
  mandatory: 'Obrigatorio',
  recommended: 'Recomendado',
}

export function AnalysisResultsClient({
  dimensionScores,
  criteriaResults,
  classificationCounts,
}: {
  dimensionScores: DimensionScoreData[]
  criteriaResults: CriterionResult[]
  classificationCounts: ClassificationCount[]
}) {
  const [selectedCriterion, setSelectedCriterion] = useState<CriterionResult | null>(null)
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterClassification, setFilterClassification] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Filter criteria
  const filteredResults = criteriaResults.filter((r) => {
    if (filterStatus !== 'all' && r.status !== filterStatus) return false
    if (filterClassification !== 'all' && r.classification !== filterClassification) return false
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      return r.criterion_code.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)
    }
    return true
  })

  // Prepare chart data
  const failuresChartData = dimensionScores.map((d) => ({
    name: d.name,
    conforme: d.conforme,
    naoConforme: d.naoConforme,
  }))

  const radarData = dimensionScores.map((d) => ({
    dimension: d.name.length > 15 ? d.name.slice(0, 15) + '...' : d.name,
    score: Math.round(d.score * 10) / 10,
  }))

  return (
    <div>
      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <DimensionRadarChart data={radarData} />
        <CriteriaStatusChart data={classificationCounts} />
      </div>

      {/* Dimension Failures Chart */}
      {failuresChartData.length > 0 && (
        <div className="mb-8">
          <DimensionFailuresChart data={failuresChartData} />
        </div>
      )}

      {/* Criteria Table */}
      <div className="bg-card rounded-2xl border border-border/50 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Criterios ({filteredResults.length} de {criteriaResults.length})
          </h3>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-4">
          <input
            type="text"
            placeholder="Buscar por codigo ou descricao..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-background border border-border/50 rounded-lg px-3 py-2 text-sm flex-1 min-w-[200px] focus:outline-none focus:ring-1 focus:ring-assesi-blue/50"
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-background border border-border/50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-assesi-blue/50"
          >
            <option value="all">Todos os Status</option>
            <option value="conforme">Conforme</option>
            <option value="nao_conforme">Nao Conforme</option>
            <option value="nao_encontrado">Nao Encontrado</option>
          </select>
          <select
            value={filterClassification}
            onChange={(e) => setFilterClassification(e.target.value)}
            className="bg-background border border-border/50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-assesi-blue/50"
          >
            <option value="all">Todas Classificacoes</option>
            <option value="essential">Essenciais</option>
            <option value="mandatory">Obrigatorios</option>
            <option value="recommended">Recomendados</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/30">
                <th className="text-left py-3 px-2 text-xs uppercase tracking-wider text-muted-foreground font-medium">Codigo</th>
                <th className="text-left py-3 px-2 text-xs uppercase tracking-wider text-muted-foreground font-medium">Descricao</th>
                <th className="text-left py-3 px-2 text-xs uppercase tracking-wider text-muted-foreground font-medium">Classificacao</th>
                <th className="text-left py-3 px-2 text-xs uppercase tracking-wider text-muted-foreground font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredResults.map((r) => {
                const st = statusConfig[r.status] || statusConfig.erro
                return (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedCriterion(selectedCriterion?.id === r.id ? null : r)}
                    className={`border-b border-border/20 cursor-pointer transition-colors hover:bg-accent/30 ${
                      selectedCriterion?.id === r.id ? 'bg-accent/20' : ''
                    }`}
                  >
                    <td className="py-3 px-2 font-mono text-xs">{r.criterion_code}</td>
                    <td className="py-3 px-2 max-w-md">
                      <p className="truncate">{r.description || r.criterion_code}</p>
                    </td>
                    <td className="py-3 px-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        r.classification === 'essential' ? 'bg-assesi-red/10 text-assesi-red' :
                        r.classification === 'mandatory' ? 'bg-assesi-blue/10 text-assesi-blue' :
                        'bg-assesi-yellow/10 text-assesi-yellow'
                      }`}>
                        {classificationLabels[r.classification] || r.classification}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${st.bg} ${st.color}`}>
                        {st.label}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filteredResults.length === 0 && (
            <p className="text-center text-muted-foreground/60 py-8 text-sm">Nenhum criterio encontrado com os filtros selecionados</p>
          )}
        </div>
      </div>

      {/* Evidence Drawer */}
      {selectedCriterion && (
        <EvidenceDrawer
          criterion={selectedCriterion}
          onClose={() => setSelectedCriterion(null)}
        />
      )}
    </div>
  )
}

function EvidenceDrawer({ criterion, onClose }: { criterion: CriterionResult; onClose: () => void }) {
  const st = statusConfig[criterion.status] || statusConfig.erro

  const allVerificationItems = [
    { name: 'Disponibilidade', key: 'availability_score' as const },
    { name: 'Atualidade', key: 'recency_score' as const },
    { name: 'Serie Historica', key: 'historical_series_score' as const },
    { name: 'Formato Download', key: 'downloadable_format_score' as const },
    { name: 'Busca/Filtro', key: 'search_filter_score' as const },
  ]

  // Only show sub-items that were actually evaluated (score > -1 means it was checked)
  // Since scores are 0 or 1, we show all items that have a defined score
  const verificationItems = allVerificationItems.map((item) => ({
    name: item.name,
    score: criterion[item.key],
  }))

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-lg bg-card border-l border-border/50 h-full overflow-y-auto p-6 animate-in slide-in-from-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <p className="text-xs text-muted-foreground font-mono mb-1">{criterion.criterion_code}</p>
            <h3 className="text-lg font-bold">{criterion.description || criterion.criterion_code}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Status + Classification */}
        <div className="flex items-center gap-3 mb-6">
          <span className={`text-sm font-medium px-3 py-1 rounded-full ${st.bg} ${st.color}`}>
            {st.label}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${
            criterion.classification === 'essential' ? 'bg-assesi-red/10 text-assesi-red' :
            criterion.classification === 'mandatory' ? 'bg-assesi-blue/10 text-assesi-blue' :
            'bg-assesi-yellow/10 text-assesi-yellow'
          }`}>
            {classificationLabels[criterion.classification] || criterion.classification}
          </span>
        </div>

        {/* Verification Sub-Items */}
        <div className="mb-6">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Itens de Verificacao
          </h4>
          <div className="space-y-2">
            {verificationItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-base ${item.score > 0 ? 'text-assesi-green' : 'text-assesi-red'}`}>
                    {item.score > 0 ? '✓' : '✗'}
                  </span>
                  <span className="text-sm">{item.name}</span>
                </div>
                <span className={`text-sm font-medium ${item.score > 0 ? 'text-assesi-green' : 'text-assesi-red'}`}>
                  {item.score > 0 ? 'SIM' : 'NAO'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Source URL */}
        {criterion.source_url && (
          <div className="mb-6">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              URL Fonte
            </h4>
            <a
              href={criterion.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-assesi-blue hover:text-assesi-blue/80 break-all transition-colors"
            >
              {criterion.source_url} ↗
            </a>
            <p className="text-xs text-muted-foreground mt-1">
              Encontrado via: {criterion.found_via}
            </p>
          </div>
        )}

        {/* Evidence Notes */}
        {criterion.evidence_notes && (
          <div className="mb-6">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Evidencias
            </h4>
            <div className="bg-background rounded-lg border border-border/30 p-3">
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{criterion.evidence_notes}</p>
            </div>
          </div>
        )}

        {/* Recommendation */}
        {criterion.recommendation && (
          <div className="mb-6">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Recomendacao
            </h4>
            <div className="bg-assesi-blue/5 rounded-lg border border-assesi-blue/20 p-3">
              <p className="text-sm">{criterion.recommendation}</p>
            </div>
          </div>
        )}

        {/* Dimension */}
        <div className="border-t border-border/30 pt-4">
          <p className="text-xs text-muted-foreground">
            Dimensao: <span className="text-foreground">{criterion.dimension}</span>
          </p>
        </div>
      </div>
    </div>
  )
}
