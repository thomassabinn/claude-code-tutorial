'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { deleteAnalysis } from '@/app/actions'

type Analysis = {
  id: string
  status: string
  overall_score: number | null
  seal: string | null
  progress: { pct: number; step: string; total: number; completed: number; errors: number } | null
  duration_seconds: number | null
  error_message: string | null
  created_at: string
  started_at: string | null
  completed_at: string | null
  municipality_id: string
  municipality_name: string
  municipality_state: string
  municipality_entity: string
  triggered_by: string | null
  criteria_analyzed: number | null
  essential_met: number | null
  essential_total: number | null
  mandatory_met: number | null
  recommended_met: number | null
}

type Municipality = {
  id: string
  name: string
  state_code: string
  entity_type: string
  current_score: number | null
  current_seal: string | null
}

const statusConfig: Record<string, { label: string; color: string; bg: string; dotBg: string }> = {
  completed: { label: 'Concluída', color: 'text-assesi-green', bg: 'bg-assesi-green/10', dotBg: 'bg-assesi-green' },
  running: { label: 'Em andamento', color: 'text-assesi-yellow', bg: 'bg-assesi-yellow/10', dotBg: 'bg-assesi-yellow' },
  failed: { label: 'Falhou', color: 'text-assesi-red', bg: 'bg-assesi-red/10', dotBg: 'bg-assesi-red' },
  pending: { label: 'Pendente', color: 'text-muted-foreground', bg: 'bg-muted/10', dotBg: 'bg-muted-foreground' },
}

const sealConfig: Record<string, { label: string; emoji: string; color: string }> = {
  diamante: { label: 'Diamante', emoji: '💎', color: 'text-assesi-blue' },
  ouro: { label: 'Ouro', emoji: '🥇', color: 'text-assesi-yellow' },
  prata: { label: 'Prata', emoji: '🥈', color: 'text-gray-400' },
  elevado: { label: 'Elevado', emoji: '🏅', color: 'text-purple-400' },
  intermediario: { label: 'Intermediário', emoji: '📊', color: 'text-amber-400' },
  basico: { label: 'Básico', emoji: '📋', color: 'text-orange-400' },
  inicial: { label: 'Inicial', emoji: '🔰', color: 'text-red-400' },
  bronze: { label: 'Bronze', emoji: '🥉', color: 'text-assesi-yellow' },
  inexistente: { label: 'Inexistente', emoji: '—', color: 'text-assesi-red' },
}

export function AnalysesClient({
  analyses: initialAnalyses,
  municipalities,
}: {
  analyses: Analysis[]
  municipalities: Municipality[]
}) {
  const [analyses, setAnalyses] = useState(initialAnalyses)
  const [filter, setFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const router = useRouter()

  // New analysis form state
  const [showNewAnalysis, setShowNewAnalysis] = useState(false)
  const [selectedMunicipality, setSelectedMunicipality] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [analysisConfig, setAnalysisConfig] = useState({
    includeAiAnalysis: false,
    criteriaScope: 'all' as 'all' | 'essential' | 'essential_mandatory',
  })

  // Poll running analyses for live progress
  const runningIds = analyses.filter(a => a.status === 'running').map(a => a.id)

  const pollRunning = useCallback(async () => {
    for (const id of runningIds) {
      try {
        const res = await fetch(`/api/analysis/status/${id}`)
        if (res.ok) {
          const data = await res.json()
          setAnalyses(prev => prev.map(a => a.id === id ? {
            ...a,
            status: data.status,
            progress: data.progress,
            overall_score: data.overall_score,
            seal: data.seal,
            duration_seconds: data.duration_seconds,
            error_message: data.error_message,
            criteria_analyzed: data.criteria_analyzed,
            essential_met: data.essential_met,
            essential_total: data.essential_total,
            mandatory_met: data.mandatory_met,
            recommended_met: data.recommended_met,
          } : a))
        }
      } catch {
        // Ignore poll errors
      }
    }
  }, [runningIds])

  useEffect(() => {
    if (runningIds.length === 0) return
    pollRunning()
    const interval = setInterval(pollRunning, 2500)
    return () => clearInterval(interval)
  }, [runningIds.length, pollRunning])

  // Start new analysis
  const startAnalysis = async () => {
    if (!selectedMunicipality) return
    setIsStarting(true)
    setStartError(null)

    try {
      const res = await fetch('/api/analysis/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          municipalityId: selectedMunicipality,
          includeAiAnalysis: analysisConfig.includeAiAnalysis,
          criteriaScope: analysisConfig.criteriaScope,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setStartError(data.error || 'Erro ao iniciar análise')
        return
      }

      const muni = municipalities.find(m => m.id === selectedMunicipality)

      // Add to list immediately
      const newAnalysis: Analysis = {
        id: data.analysisId,
        status: 'running',
        overall_score: null,
        seal: null,
        progress: { pct: 0, step: 'Iniciando...', total: 0, completed: 0, errors: 0 },
        duration_seconds: null,
        error_message: null,
        created_at: new Date().toISOString(),
        started_at: new Date().toISOString(),
        completed_at: null,
        municipality_id: selectedMunicipality,
        municipality_name: muni?.name || 'Desconhecido',
        municipality_state: muni?.state_code || '',
        municipality_entity: muni?.entity_type || '',
        triggered_by: null,
        criteria_analyzed: null,
        essential_met: null,
        essential_total: null,
        mandatory_met: null,
        recommended_met: null,
      }
      setAnalyses(prev => [newAnalysis, ...prev])
      setShowNewAnalysis(false)
      setSelectedMunicipality('')

      // Fire engine (fire-and-forget)
      fetch(`/api/analysis/run/${data.analysisId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          accessToken: data.accessToken,
          config: data.config,
        }),
      }).catch(err => console.error('[AnalysesPage] Engine error:', err))

    } catch {
      setStartError('Erro de conexão')
    } finally {
      setIsStarting(false)
    }
  }

  // Cancel running analysis
  const handleCancel = async (analysisId: string) => {
    try {
      const res = await fetch(`/api/analysis/cancel/${analysisId}`, { method: 'POST' })
      if (res.ok) {
        setAnalyses(prev => prev.map(a => a.id === analysisId
          ? { ...a, status: 'failed', error_message: 'Cancelada pelo usuário' }
          : a
        ))
      }
    } catch {
      // Ignore
    }
  }

  // Delete analysis
  const handleDelete = async (analysisId: string, municipalityId: string) => {
    setDeletingId(analysisId)
    const result = await deleteAnalysis(analysisId, municipalityId)
    if (result?.error) {
      alert(result.error)
    } else {
      setAnalyses(prev => prev.filter(a => a.id !== analysisId))
      router.refresh()
    }
    setDeletingId(null)
    setConfirmId(null)
  }

  // Filtered analyses
  const filtered = analyses.filter(a => {
    if (filter !== 'all' && a.status !== filter) return false
    if (search) {
      const q = search.toLowerCase()
      return a.municipality_name.toLowerCase().includes(q) || a.municipality_state.toLowerCase().includes(q)
    }
    return true
  })

  const counts = {
    all: analyses.length,
    completed: analyses.filter(a => a.status === 'completed').length,
    running: analyses.filter(a => a.status === 'running').length,
    failed: analyses.filter(a => a.status === 'failed').length,
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold mb-1 font-display">Análises PNTP</h2>
          <p className="text-muted-foreground text-sm">
            Gerencie e acompanhe todas as análises de transparência
          </p>
        </div>
        <button
          onClick={() => { setShowNewAnalysis(!showNewAnalysis); setStartError(null) }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-assesi-green hover:bg-assesi-green/80 text-white font-semibold rounded-xl text-sm relative overflow-hidden before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.5)_50%,transparent_75%,transparent_100%)] before:bg-[length:250%_250%,100%_100%] before:bg-[position:200%_0,0_0] before:bg-no-repeat before:transition-[background-position_0s_ease] before:duration-1000 hover:before:bg-[position:-100%_0,0_0] transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={showNewAnalysis ? 'M6 18L18 6M6 6l12 12' : 'M12 4v16m8-8H4'} />
          </svg>
          {showNewAnalysis ? 'Fechar' : 'Nova Análise'}
        </button>
      </div>

      {/* New Analysis Panel */}
      {showNewAnalysis && (
        <div className="bg-card rounded-xl border border-assesi-green/30 p-5 mb-6 animate-in slide-in-from-top-2 duration-200">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-assesi-green/10 flex items-center justify-center text-sm">🚀</span>
            Iniciar Nova Análise
          </h3>

          {municipalities.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-muted-foreground text-sm mb-3">Nenhum município cadastrado.</p>
              <Link
                href="/dashboard/municipalities/new"
                className="text-assesi-blue hover:underline text-sm font-medium"
              >
                Cadastrar município primeiro →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Municipality selector */}
              <div>
                <label className="text-sm font-medium mb-2 block">Município</label>
                <select
                  value={selectedMunicipality}
                  onChange={e => setSelectedMunicipality(e.target.value)}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-assesi-green/50"
                >
                  <option value="">Selecione um município...</option>
                  {municipalities.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.state_code} ({m.entity_type === 'executive' ? 'Executivo' : 'Legislativo'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Scope */}
              <div>
                <label className="text-sm font-medium mb-2 block">Escopo dos Critérios</label>
                <div className="flex gap-2 flex-wrap">
                  {[
                    { value: 'all', label: 'Todos (103)' },
                    { value: 'essential_mandatory', label: 'Essenciais + Obrigatórios' },
                    { value: 'essential', label: 'Apenas Essenciais (11)' },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setAnalysisConfig(c => ({ ...c, criteriaScope: opt.value as typeof c.criteriaScope }))}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        analysisConfig.criteriaScope === opt.value
                          ? 'border-assesi-green bg-assesi-green/10 text-assesi-green'
                          : 'border-border hover:border-assesi-green/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* AI toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium">Análise IA (Claude)</label>
                  <p className="text-xs text-muted-foreground">Para critérios que exigem análise de PDF</p>
                </div>
                <button
                  onClick={() => setAnalysisConfig(c => ({ ...c, includeAiAnalysis: !c.includeAiAnalysis }))}
                  className={`w-11 h-6 rounded-full transition-colors relative ${
                    analysisConfig.includeAiAnalysis ? 'bg-assesi-green' : 'bg-muted-foreground/30'
                  }`}
                >
                  <span
                    className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform"
                    style={{ left: analysisConfig.includeAiAnalysis ? '22px' : '2px' }}
                  />
                </button>
              </div>

              {startError && (
                <p className="text-sm text-red-400 bg-red-400/5 rounded-lg px-3 py-2">{startError}</p>
              )}

              <div className="flex gap-2">
                <button
                  onClick={startAnalysis}
                  disabled={!selectedMunicipality || isStarting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg bg-assesi-green hover:bg-assesi-green/80 text-white disabled:opacity-50 relative overflow-hidden before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.5)_50%,transparent_75%,transparent_100%)] before:bg-[length:250%_250%,100%_100%] before:bg-[position:200%_0,0_0] before:bg-no-repeat before:transition-[background-position_0s_ease] before:duration-1000 hover:before:bg-[position:-100%_0,0_0] transition-colors"
                >
                  {isStarting ? 'Iniciando...' : 'Confirmar e Iniciar'}
                </button>
                <button
                  onClick={() => { setShowNewAnalysis(false); setStartError(null) }}
                  className="px-4 py-2.5 text-sm rounded-lg border border-border hover:bg-accent transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {([
          { key: 'all', label: 'Total', count: counts.all, borderColor: 'border-assesi-blue', textColor: '' },
          { key: 'running', label: 'Em Andamento', count: counts.running, borderColor: 'border-assesi-yellow', textColor: 'text-assesi-yellow' },
          { key: 'completed', label: 'Concluídas', count: counts.completed, borderColor: 'border-assesi-green', textColor: 'text-assesi-green' },
          { key: 'failed', label: 'Falharam', count: counts.failed, borderColor: 'border-red-400', textColor: 'text-red-400' },
        ] as const).map(s => (
          <button
            key={s.key}
            onClick={() => setFilter(s.key)}
            className={`bg-card rounded-xl border p-4 text-left transition-colors ${
              filter === s.key ? s.borderColor : 'border-border/50 hover:border-border'
            }`}
          >
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{s.label}</p>
            <p className={`text-2xl font-bold font-display ${s.textColor}`}>{s.count}</p>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Buscar por município..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full md:w-80 bg-card border border-border/50 rounded-lg px-4 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-assesi-blue/50"
        />
      </div>

      {/* Analyses list */}
      {filtered.length === 0 ? (
        <div className="bg-card rounded-2xl border border-border/50 p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-assesi-green/10 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-assesi-green" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold mb-2">
            {filter !== 'all' || search ? 'Nenhuma análise encontrada' : 'Nenhuma análise realizada'}
          </h3>
          <p className="text-muted-foreground text-sm">
            {filter !== 'all' || search
              ? 'Tente alterar o filtro ou a busca.'
              : 'Inicie sua primeira análise PNTP clicando em "Nova Análise".'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(a => {
            const st = statusConfig[a.status] || statusConfig.failed
            const seal = a.seal ? sealConfig[a.seal] : null
            const isRunning = a.status === 'running'
            const isConfirming = confirmId === a.id
            const isDeleting = deletingId === a.id

            return (
              <div key={a.id} className="bg-card rounded-xl border border-border/50 overflow-hidden hover:border-border transition-colors">
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        a.municipality_entity === 'executive' ? 'bg-assesi-blue/10' : 'bg-assesi-green/10'
                      }`}>
                        <span className="text-lg">
                          {a.municipality_entity === 'executive' ? '🏛️' : '📜'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/dashboard/municipalities/${a.municipality_id}`}
                            className="font-semibold text-sm hover:text-assesi-blue transition-colors"
                          >
                            {a.municipality_name}
                          </Link>
                          <span className="text-xs text-muted-foreground">{a.municipality_state}</span>
                          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${st.bg} ${st.color}`}>
                            {st.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                          <span>{new Date(a.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                          {a.duration_seconds != null && <span>• {a.duration_seconds}s</span>}
                          {a.criteria_analyzed != null && <span>• {a.criteria_analyzed} critérios</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {/* Score + Seal */}
                      {a.overall_score != null && (
                        <div className="text-right">
                          <p className="text-lg font-bold">{Number(a.overall_score).toFixed(1)}</p>
                          {seal && (
                            <p className={`text-xs ${seal.color}`}>{seal.emoji} {seal.label}</p>
                          )}
                        </div>
                      )}

                      {/* View results */}
                      {a.status === 'completed' && (
                        <Link
                          href={`/dashboard/municipalities/${a.municipality_id}/analysis/${a.id}`}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-assesi-blue/10 text-assesi-blue hover:bg-assesi-blue/20 transition-colors"
                        >
                          Ver Resultados
                        </Link>
                      )}

                      {/* Cancel running */}
                      {isRunning && (
                        <button
                          onClick={() => handleCancel(a.id)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          Cancelar
                        </button>
                      )}

                      {/* Delete */}
                      {!isRunning && (
                        isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleDelete(a.id, a.municipality_id)}
                              disabled={isDeleting}
                              className="text-[11px] font-medium text-white bg-red-500 hover:bg-red-600 px-2.5 py-1 rounded transition-colors disabled:opacity-50"
                            >
                              {isDeleting ? '...' : 'Excluir'}
                            </button>
                            <button
                              onClick={() => setConfirmId(null)}
                              className="text-[11px] text-muted-foreground hover:text-foreground px-1.5 py-1 transition-colors"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmId(a.id)}
                            className="text-muted-foreground/50 hover:text-red-400 transition-colors p-1"
                            title="Excluir análise"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Running progress bar */}
                  {isRunning && a.progress && (
                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">{a.progress.step}</span>
                        <span className="font-mono font-bold">{a.progress.pct}%</span>
                      </div>
                      <div className="w-full h-2 bg-background rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-assesi-blue to-assesi-green transition-all duration-700 ease-out"
                          style={{ width: `${a.progress.pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{a.progress.completed}/{a.progress.total} critérios</span>
                        {a.progress.errors > 0 && (
                          <span className="text-red-400">{a.progress.errors} erros</span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Completed stats row */}
                  {a.status === 'completed' && a.essential_met != null && (
                    <div className="mt-3 flex items-center gap-4 text-xs flex-wrap">
                      <span>
                        <span className="font-medium text-assesi-green">{a.essential_met}/{a.essential_total}</span>
                        <span className="text-muted-foreground ml-1">essenciais</span>
                      </span>
                      {a.mandatory_met != null && (
                        <span>
                          <span className="font-medium text-assesi-yellow">{a.mandatory_met}</span>
                          <span className="text-muted-foreground ml-1">obrigatórios</span>
                        </span>
                      )}
                      {a.recommended_met != null && (
                        <span>
                          <span className="font-medium text-assesi-blue">{a.recommended_met}</span>
                          <span className="text-muted-foreground ml-1">recomendados</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Failed error message */}
                  {a.status === 'failed' && a.error_message && (
                    <p className="text-xs text-red-400 mt-3 bg-red-400/5 rounded-lg px-3 py-2">{a.error_message}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
