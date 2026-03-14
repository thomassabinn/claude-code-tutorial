'use client'

import { useState, useEffect, useCallback } from 'react'
import { SEAL_LABELS, SEAL_EMOJI, SEAL_TEXT_CLASS } from '@/lib/seals'

interface AnalysisProgress {
  pct: number
  step: string
  total: number
  completed: number
  errors: number
  currentCriterion?: string
}

interface AnalysisStatus {
  id: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  progress: AnalysisProgress | null
  overall_score: number | null
  seal: string | null
  essential_met: number | null
  essential_total: number | null
  mandatory_met: number | null
  recommended_met: number | null
  criteria_analyzed: number | null
  duration_seconds: number | null
  error_message: string | null
}


export function AnalysisProgressPanel({
  municipalityId,
  municipalityName,
  onComplete,
}: {
  municipalityId: string
  municipalityName: string
  onComplete?: () => void
}) {
  const [isStarting, setIsStarting] = useState(false)
  const [analysisId, setAnalysisId] = useState<string | null>(null)
  const [status, setStatus] = useState<AnalysisStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showConfig, setShowConfig] = useState(false)
  const [config, setConfig] = useState({
    includeAiAnalysis: true,
    criteriaScope: 'all' as 'all' | 'essential' | 'essential_mandatory',
  })

  // Start analysis — two-step flow
  const startAnalysis = async () => {
    setIsStarting(true)
    setError(null)

    try {
      // Step 1: Create analysis record (fast — returns immediately)
      const response = await fetch('/api/analysis/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          municipalityId,
          includeAiAnalysis: config.includeAiAnalysis,
          criteriaScope: config.criteriaScope,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Erro ao iniciar analise')
        if (data.analysisId) setAnalysisId(data.analysisId)
        return
      }

      // Set analysisId immediately to start polling
      setAnalysisId(data.analysisId)
      setShowConfig(false)

      // Step 2: Fire engine execution (fire-and-forget — don't await)
      fetch(`/api/analysis/run/${data.analysisId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          accessToken: data.accessToken,
          config: data.config,
        }),
      }).then(r => r.ok ? console.log('[Client] Engine started') : r.text().then(t => console.error('[Client] Engine error:', t)))
        .catch(err => console.error('[Client] Engine fire-and-forget error:', err))

    } catch (err) {
      setError('Erro de conexao')
      console.error(err)
    } finally {
      setIsStarting(false)
    }
  }

  // Poll for progress
  const pollStatus = useCallback(async () => {
    if (!analysisId) return
    try {
      const response = await fetch(`/api/analysis/status/${analysisId}`)
      if (response.ok) {
        const data = await response.json()
        setStatus(data)
        if (data.status === 'completed' || data.status === 'failed') {
          onComplete?.()
        }
      }
    } catch {
      // Ignore poll errors
    }
  }, [analysisId, onComplete])

  useEffect(() => {
    if (!analysisId) return
    pollStatus() // Initial poll
    const interval = setInterval(pollStatus, 2000)
    return () => clearInterval(interval)
  }, [analysisId, pollStatus])

  const isRunning = status?.status === 'running'
  const isCompleted = status?.status === 'completed'
  const isFailed = status?.status === 'failed'
  const progress = status?.progress

  return (
    <div className="bg-card rounded-xl border border-border/50 overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-border/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-assesi-green/10 flex items-center justify-center">
              <span className="text-lg">{isRunning ? '⏳' : isCompleted ? '✅' : isFailed ? '❌' : '🚀'}</span>
            </div>
            <div>
              <h4 className="font-semibold">Analise PNTP 2025</h4>
              <p className="text-xs text-muted-foreground">{municipalityName}</p>
            </div>
          </div>

          {!analysisId && !showConfig && (
            <button
              onClick={() => setShowConfig(true)}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-assesi-green hover:bg-assesi-green/80 text-white relative overflow-hidden before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.5)_50%,transparent_75%,transparent_100%)] before:bg-[length:250%_250%,100%_100%] before:bg-[position:200%_0,0_0] before:bg-no-repeat before:transition-[background-position_0s_ease] before:duration-1000 hover:before:bg-[position:-100%_0,0_0] transition-colors"
            >
              Iniciar Analise
            </button>
          )}
        </div>
      </div>

      {/* Config Panel */}
      {showConfig && !analysisId && (
        <div className="p-5 space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">Escopo dos Criterios</label>
            <div className="flex gap-2">
              {[
                { value: 'all', label: 'Todos (103)' },
                { value: 'essential_mandatory', label: 'Essenciais + Obrigatorios (80)' },
                { value: 'essential', label: 'Apenas Essenciais (11)' },
              ].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setConfig(c => ({ ...c, criteriaScope: opt.value as typeof c.criteriaScope }))}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    config.criteriaScope === opt.value
                      ? 'border-assesi-blue bg-assesi-blue/10 text-assesi-blue'
                      : 'border-border hover:border-assesi-blue/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium">Analise IA (Claude)</label>
              <p className="text-xs text-muted-foreground">Para criterios que exigem PDF</p>
            </div>
            <button
              onClick={() => setConfig(c => ({ ...c, includeAiAnalysis: !c.includeAiAnalysis }))}
              className={`w-11 h-6 rounded-full transition-colors relative ${
                config.includeAiAnalysis ? 'bg-assesi-green' : 'bg-muted-foreground/30'
              }`}
            >
              <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                config.includeAiAnalysis ? 'left-5.5' : 'left-0.5'
              }`} style={{ left: config.includeAiAnalysis ? '22px' : '2px' }} />
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={startAnalysis}
              disabled={isStarting}
              className="flex-1 px-4 py-2 text-sm font-medium rounded-lg bg-assesi-green hover:bg-assesi-green/80 text-white disabled:opacity-50 relative overflow-hidden before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.5)_50%,transparent_75%,transparent_100%)] before:bg-[length:250%_250%,100%_100%] before:bg-[position:200%_0,0_0] before:bg-no-repeat before:transition-[background-position_0s_ease] before:duration-1000 hover:before:bg-[position:-100%_0,0_0] transition-colors"
            >
              {isStarting ? 'Iniciando...' : 'Confirmar e Iniciar'}
            </button>
            <button
              onClick={() => setShowConfig(false)}
              className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-accent transition-colors"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-500/10 border-t border-red-500/20">
          <p className="text-sm text-red-400">{error}</p>
          {analysisId && (
            <button
              onClick={async () => {
                try {
                  const res = await fetch(`/api/analysis/cancel/${analysisId}`, { method: 'POST' })
                  if (res.ok) {
                    setAnalysisId(null)
                    setStatus(null)
                    setError(null)
                  } else {
                    const data = await res.json()
                    setError(data.error || 'Erro ao cancelar')
                  }
                } catch {
                  setError('Erro de conexao ao cancelar')
                }
              }}
              className="mt-2 px-4 py-2 text-sm font-medium rounded-lg border border-red-500/30 hover:bg-red-500/10 text-red-400 transition-colors"
            >
              Cancelar Analise Presa
            </button>
          )}
        </div>
      )}

      {/* Progress */}
      {isRunning && progress && (
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{progress.step}</span>
            <span className="font-mono font-bold">{progress.pct}%</span>
          </div>
          <div className="w-full h-3 bg-background rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-assesi-blue to-assesi-green transition-all duration-700 ease-out"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{progress.completed}/{progress.total} criterios</span>
            {progress.errors > 0 && (
              <span className="text-red-400">{progress.errors} erros</span>
            )}
          </div>
        </div>
      )}

      {/* Completed */}
      {isCompleted && status && (
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center p-3 bg-background rounded-lg">
              <p className="text-2xl font-bold font-display">{status.overall_score?.toFixed(1)}</p>
              <p className="text-xs text-muted-foreground">Score</p>
            </div>
            <div className="text-center p-3 bg-background rounded-lg">
              {status.seal && SEAL_LABELS[status.seal] ? (
                <>
                  <p className={`text-2xl font-bold font-display ${SEAL_TEXT_CLASS[status.seal]}`}>
                    {SEAL_EMOJI[status.seal]}
                  </p>
                  <p className="text-xs text-muted-foreground">{SEAL_LABELS[status.seal]}</p>
                </>
              ) : (
                <p className="text-2xl font-bold text-muted-foreground font-display">—</p>
              )}
            </div>
            <div className="text-center p-3 bg-background rounded-lg">
              <p className="text-2xl font-bold font-display">{status.duration_seconds}s</p>
              <p className="text-xs text-muted-foreground">Duracao</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div>
              <span className="font-medium text-assesi-green">{status.essential_met}/{status.essential_total}</span>
              <span className="text-muted-foreground ml-1">essenciais</span>
            </div>
            <div>
              <span className="font-medium text-assesi-yellow">{status.mandatory_met}</span>
              <span className="text-muted-foreground ml-1">obrigatorios</span>
            </div>
            <div>
              <span className="font-medium text-assesi-blue">{status.recommended_met}</span>
              <span className="text-muted-foreground ml-1">recomendados</span>
            </div>
          </div>
          <a
            href={`/dashboard/municipalities/${municipalityId}/analysis/${analysisId}`}
            className="block w-full text-center px-4 py-2.5 text-sm font-medium rounded-lg bg-assesi-blue hover:bg-assesi-blue/90 text-white transition-colors"
          >
            Ver Resultados Completos →
          </a>
        </div>
      )}

      {/* Failed */}
      {isFailed && (
        <div className="p-5 space-y-3">
          <p className="text-sm text-red-400">Analise falhou: {status?.error_message || 'Erro desconhecido'}</p>
          <button
            onClick={() => { setAnalysisId(null); setStatus(null); setError(null); setShowConfig(true) }}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-accent transition-colors"
          >
            Tentar Novamente
          </button>
        </div>
      )}
    </div>
  )
}
