'use client'

import { useState, useTransition, useCallback } from 'react'
import { saveUrlMapping, deleteUrlMapping } from './actions'
import { naturalSortCriterionCode } from '@/lib/sort-utils'

type Criterion = {
  id: string
  code: string
  description: string
  classification: string
  dimension: string
  dimension_weight: number
  criterion_weight: number
  requires_pdf: boolean
}

type UrlMapping = {
  url: string
  id: string
  status: string
}

type CrawlSuggestion = {
  criterionCode: string
  url: string
  linkText: string
  confidence: 'high' | 'medium' | 'low'
  section: string
}

type Props = {
  municipalityId: string
  portalUrl: string
  dimensions: Record<string, Criterion[]>
  urlMap: Record<string, UrlMapping>
  entityType: string
}

const classificationBadge: Record<string, { label: string; color: string; bg: string }> = {
  essential: { label: 'Essencial', color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
  mandatory: { label: 'Obrigatório', color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/20' },
  recommended: { label: 'Recomendado', color: 'text-green-400', bg: 'bg-green-400/10 border-green-400/20' },
}

const confidenceConfig = {
  high: { label: 'Alta', color: 'text-assesi-green', bg: 'bg-assesi-green/10 border-assesi-green/20' },
  medium: { label: 'Média', color: 'text-assesi-yellow', bg: 'bg-assesi-yellow/10 border-assesi-yellow/20' },
  low: { label: 'Baixa', color: 'text-assesi-orange', bg: 'bg-assesi-orange/10 border-assesi-orange/20' },
}

// Crawl loading messages
const CRAWL_STEPS = [
  'Conectando ao portal...',
  'Analisando estrutura da página...',
  'Extraindo links do portal...',
  'Navegando subpáginas...',
  'Classificando links por área...',
  'Associando links aos critérios PNTP...',
  'Calculando confiança das sugestões...',
  'Finalizando análise...',
]

export function UrlDictionaryClient({ municipalityId, portalUrl, dimensions, urlMap, entityType }: Props) {
  const [expandedDimensions, setExpandedDimensions] = useState<Record<string, boolean>>({})
  const [editingCriteria, setEditingCriteria] = useState<Record<string, string>>({})
  const [localUrlMap, setLocalUrlMap] = useState(urlMap)
  const [isPending, startTransition] = useTransition()
  const [savingCodes, setSavingCodes] = useState<Set<string>>(new Set())
  const [feedback, setFeedback] = useState<Record<string, { type: 'success' | 'error'; message: string }>>({})

  // Auto-crawl state
  const [isCrawling, setIsCrawling] = useState(false)
  const [crawlStep, setCrawlStep] = useState(0)
  const [crawlError, setCrawlError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<CrawlSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [acceptedSuggestions, setAcceptedSuggestions] = useState<Set<string>>(new Set())
  const [rejectedSuggestions, setRejectedSuggestions] = useState<Set<string>>(new Set())
  const [isSavingSuggestions, setIsSavingSuggestions] = useState(false)

  const toggleDimension = (dim: string) => {
    setExpandedDimensions(prev => ({ ...prev, [dim]: !prev[dim] }))
  }

  const handleSave = async (criterionCode: string) => {
    const url = editingCriteria[criterionCode]
    if (!url?.trim()) return

    setSavingCodes(prev => new Set(prev).add(criterionCode))

    const formData = new FormData()
    formData.set('municipality_id', municipalityId)
    formData.set('criterion_code', criterionCode)
    formData.set('url', url.trim())
    if (localUrlMap[criterionCode]?.id) {
      formData.set('existing_id', localUrlMap[criterionCode].id)
    }

    startTransition(async () => {
      const result = await saveUrlMapping(formData)
      setSavingCodes(prev => {
        const next = new Set(prev)
        next.delete(criterionCode)
        return next
      })

      if (result?.error) {
        setFeedback(prev => ({ ...prev, [criterionCode]: { type: 'error', message: result.error } }))
      } else {
        setLocalUrlMap(prev => ({
          ...prev,
          [criterionCode]: { url: url.trim(), id: result?.id || prev[criterionCode]?.id || '', status: 'active' }
        }))
        setEditingCriteria(prev => {
          const next = { ...prev }
          delete next[criterionCode]
          return next
        })
        setFeedback(prev => ({ ...prev, [criterionCode]: { type: 'success', message: 'URL salva!' } }))
        setTimeout(() => setFeedback(prev => {
          const next = { ...prev }
          delete next[criterionCode]
          return next
        }), 2000)
      }
    })
  }

  const handleDelete = async (criterionCode: string) => {
    const mapping = localUrlMap[criterionCode]
    if (!mapping?.id) return

    setSavingCodes(prev => new Set(prev).add(criterionCode))

    startTransition(async () => {
      const result = await deleteUrlMapping(mapping.id)
      setSavingCodes(prev => {
        const next = new Set(prev)
        next.delete(criterionCode)
        return next
      })

      if (result?.error) {
        setFeedback(prev => ({ ...prev, [criterionCode]: { type: 'error', message: result.error } }))
      } else {
        setLocalUrlMap(prev => {
          const next = { ...prev }
          delete next[criterionCode]
          return next
        })
        setFeedback(prev => ({ ...prev, [criterionCode]: { type: 'success', message: 'URL removida!' } }))
        setTimeout(() => setFeedback(prev => {
          const next = { ...prev }
          delete next[criterionCode]
          return next
        }), 2000)
      }
    })
  }

  // Auto-crawl
  const handleAutoCrawl = useCallback(async () => {
    setIsCrawling(true)
    setCrawlError(null)
    setCrawlStep(0)
    setSuggestions([])
    setShowSuggestions(false)
    setAcceptedSuggestions(new Set())
    setRejectedSuggestions(new Set())

    // Animate through steps
    const stepInterval = setInterval(() => {
      setCrawlStep(prev => {
        if (prev < CRAWL_STEPS.length - 1) return prev + 1
        return prev
      })
    }, 2500)

    try {
      const res = await fetch('/api/analysis/crawl-urls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ municipalityId, portalUrl }),
      })

      clearInterval(stepInterval)

      if (!res.ok) {
        const data = await res.json()
        setCrawlError(data.error || `Erro HTTP ${res.status}`)
        setIsCrawling(false)
        return
      }

      const data = await res.json()

      // Filter out suggestions for already-mapped criteria
      const newSuggestions = (data.suggestions as CrawlSuggestion[]).filter(
        s => !localUrlMap[s.criterionCode]
      )

      setSuggestions(newSuggestions)
      // Accept all by default
      setAcceptedSuggestions(new Set(newSuggestions.map(s => s.criterionCode)))
      setShowSuggestions(true)
      setIsCrawling(false)
    } catch (err) {
      clearInterval(stepInterval)
      setCrawlError(err instanceof Error ? err.message : 'Erro desconhecido')
      setIsCrawling(false)
    }
  }, [municipalityId, portalUrl, localUrlMap])

  const toggleSuggestion = (code: string) => {
    setAcceptedSuggestions(prev => {
      const next = new Set(prev)
      if (next.has(code)) {
        next.delete(code)
        setRejectedSuggestions(r => new Set(r).add(code))
      } else {
        next.add(code)
        setRejectedSuggestions(r => {
          const nr = new Set(r)
          nr.delete(code)
          return nr
        })
      }
      return next
    })
  }

  const handleAcceptAll = async () => {
    const toSave = suggestions.filter(s => acceptedSuggestions.has(s.criterionCode))
    if (toSave.length === 0) {
      setShowSuggestions(false)
      return
    }

    setIsSavingSuggestions(true)
    let saved = 0

    for (const suggestion of toSave) {
      const formData = new FormData()
      formData.set('municipality_id', municipalityId)
      formData.set('criterion_code', suggestion.criterionCode)
      formData.set('url', suggestion.url)

      const result = await saveUrlMapping(formData)
      if (!result?.error && result?.id) {
        saved++
        setLocalUrlMap(prev => ({
          ...prev,
          [suggestion.criterionCode]: { url: suggestion.url, id: result.id, status: 'active' }
        }))
      }
    }

    setIsSavingSuggestions(false)
    setShowSuggestions(false)
    setSuggestions([])

    if (saved > 0) {
      setCrawlError(null)
      setFeedback(prev => ({
        ...prev,
        __crawl: { type: 'success', message: `${saved} URLs mapeadas automaticamente!` }
      }))
      setTimeout(() => setFeedback(prev => {
        const next = { ...prev }
        delete next.__crawl
        return next
      }), 4000)
    }
  }

  const dimensionOrder = Object.entries(dimensions).sort((a, b) => {
    const codeA = a[1][0]?.code || '0'
    const codeB = b[1][0]?.code || '0'
    return naturalSortCriterionCode(codeA, codeB)
  })

  return (
    <div className="space-y-4">
      {/* Auto-crawl button */}
      <div className="bg-card rounded-xl border border-border/50 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-sm mb-1">Mapeamento Automático</h3>
            <p className="text-xs text-muted-foreground">
              O sistema navega pelo portal e sugere URLs para cada critério. Você revisa e confirma.
            </p>
          </div>
          <button
            onClick={handleAutoCrawl}
            disabled={isCrawling || !portalUrl}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-assesi-blue hover:bg-assesi-blue/90 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isCrawling ? (
              <>
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Analisando...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                Auto-mapear
              </>
            )}
          </button>
        </div>

        {/* Crawl loading animation */}
        {isCrawling && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="relative w-8 h-8">
                <div className="absolute inset-0 rounded-full border-2 border-assesi-blue/20" />
                <div className="absolute inset-0 rounded-full border-2 border-assesi-blue border-t-transparent animate-spin" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{CRAWL_STEPS[crawlStep]}</p>
                <p className="text-xs text-muted-foreground">Passo {crawlStep + 1} de {CRAWL_STEPS.length}</p>
              </div>
            </div>
            <div className="w-full h-1.5 bg-background rounded-full overflow-hidden">
              <div
                className="h-full bg-assesi-blue rounded-full transition-all duration-700 ease-out"
                style={{ width: `${((crawlStep + 1) / CRAWL_STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Crawl error */}
        {crawlError && (
          <div className="mt-4 p-3 bg-red-400/10 border border-red-400/20 rounded-lg">
            <p className="text-sm text-red-400">{crawlError}</p>
          </div>
        )}

        {/* Global crawl success feedback */}
        {feedback.__crawl && (
          <div className="mt-4 p-3 bg-assesi-green/10 border border-assesi-green/20 rounded-lg">
            <p className="text-sm text-assesi-green">{feedback.__crawl.message}</p>
          </div>
        )}
      </div>

      {/* Suggestions review panel */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="bg-card rounded-xl border border-assesi-blue/30 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-sm">
                Sugestões encontradas
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {suggestions.length} critérios mapeados
                </span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Revise as sugestões. Desmarque as que não estiverem corretas.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setShowSuggestions(false); setSuggestions([]) }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-border hover:bg-accent transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleAcceptAll}
                disabled={isSavingSuggestions || acceptedSuggestions.size === 0}
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-assesi-green hover:bg-assesi-green/80 text-white disabled:opacity-50 disabled:cursor-not-allowed relative overflow-hidden before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.5)_50%,transparent_75%,transparent_100%)] before:bg-[length:250%_250%,100%_100%] before:bg-[position:200%_0,0_0] before:bg-no-repeat before:transition-[background-position_0s_ease] before:duration-1000 hover:before:bg-[position:-100%_0,0_0] transition-colors"
              >
                {isSavingSuggestions ? (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Salvando...
                  </span>
                ) : (
                  `Salvar ${acceptedSuggestions.size} selecionadas`
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1 max-h-[60vh] overflow-y-auto pr-1">
            {suggestions.map(s => {
              const isAccepted = acceptedSuggestions.has(s.criterionCode)
              const conf = confidenceConfig[s.confidence]
              return (
                <div
                  key={s.criterionCode}
                  onClick={() => toggleSuggestion(s.criterionCode)}
                  className={`flex items-start gap-3 p-3 rounded-lg cursor-pointer transition-all border ${
                    isAccepted
                      ? 'bg-assesi-green/5 border-assesi-green/20'
                      : 'bg-background/50 border-border/30 opacity-60'
                  }`}
                >
                  {/* Checkbox */}
                  <div className={`mt-0.5 w-5 h-5 rounded flex-shrink-0 flex items-center justify-center border transition-colors ${
                    isAccepted
                      ? 'bg-assesi-green border-assesi-green'
                      : 'border-border bg-background'
                  }`}>
                    {isAccepted && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-mono font-bold">{s.criterionCode}</span>
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${conf.bg} ${conf.color}`}>
                        {conf.label}
                      </span>
                      {s.linkText && (
                        <span className="text-xs text-muted-foreground truncate">
                          — {s.linkText}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-assesi-blue truncate">{s.url}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {showSuggestions && suggestions.length === 0 && !isCrawling && (
        <div className="bg-card rounded-xl border border-border/50 p-5 text-center">
          <p className="text-sm text-muted-foreground">
            Nenhuma nova sugestão encontrada. O portal pode não ter links claros ou os critérios já estão mapeados.
          </p>
        </div>
      )}

      {/* Dimensions accordion */}
      <div className="space-y-3">
        {dimensionOrder.map(([dimension, criteria]) => {
          const isExpanded = expandedDimensions[dimension]
          const mappedInDim = criteria.filter(c => localUrlMap[c.code]).length
          const totalInDim = criteria.length
          const progressPct = totalInDim > 0 ? (mappedInDim / totalInDim) * 100 : 0

          return (
            <div key={dimension} className="bg-card rounded-xl border border-border/50 overflow-hidden">
              {/* Dimension header */}
              <button
                onClick={() => toggleDimension(dimension)}
                className="w-full flex items-center justify-between p-4 hover:bg-accent/30 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <svg
                    className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="font-semibold">{dimension}</span>
                  <span className="text-xs text-muted-foreground">({totalInDim} critérios)</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-24 h-2 bg-background rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        progressPct === 100 ? 'bg-assesi-green' : progressPct > 0 ? 'bg-assesi-yellow' : 'bg-muted-foreground/20'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className={`text-xs font-medium min-w-[3rem] text-right ${
                    mappedInDim === totalInDim ? 'text-assesi-green' : 'text-muted-foreground'
                  }`}>
                    {mappedInDim}/{totalInDim}
                  </span>
                </div>
              </button>

              {/* Criteria list */}
              {isExpanded && (
                <div className="border-t border-border/30">
                  {criteria.map((c) => {
                    const mapping = localUrlMap[c.code]
                    const badge = classificationBadge[c.classification] || classificationBadge.recommended
                    const isEditing = c.code in editingCriteria
                    const isSaving = savingCodes.has(c.code)
                    const fb = feedback[c.code]

                    return (
                      <div key={c.code} className="px-4 py-3 border-b border-border/20 last:border-0 hover:bg-accent/10 transition-colors">
                        <div className="flex items-start gap-3">
                          {/* Status indicator */}
                          <div className={`mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                            mapping ? 'bg-assesi-green' : 'bg-muted-foreground/30'
                          }`} />

                          <div className="flex-1 min-w-0">
                            {/* Criterion info */}
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-mono font-bold text-foreground">{c.code}</span>
                                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${badge.bg} ${badge.color}`}>
                                  {badge.label}
                                </span>
                                {c.requires_pdf && (
                                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border border-assesi-orange/20 bg-assesi-orange/10 text-assesi-orange">
                                    PDF
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground mb-2">{c.description}</p>

                            {/* URL display or edit */}
                            {mapping && !isEditing ? (
                              <div className="flex items-center gap-2">
                                <a
                                  href={mapping.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-assesi-blue hover:text-assesi-blue/80 truncate max-w-md transition-colors"
                                >
                                  {mapping.url} ↗
                                </a>
                                <button
                                  onClick={() => setEditingCriteria(prev => ({ ...prev, [c.code]: mapping.url }))}
                                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  ✏️
                                </button>
                                <button
                                  onClick={() => handleDelete(c.code)}
                                  disabled={isSaving}
                                  className="text-xs text-muted-foreground hover:text-red-400 transition-colors"
                                >
                                  🗑️
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <input
                                  type="url"
                                  placeholder="https://transparencia.municipio.gov.br/..."
                                  value={editingCriteria[c.code] || ''}
                                  onChange={(e) => setEditingCriteria(prev => ({ ...prev, [c.code]: e.target.value }))}
                                  onKeyDown={(e) => e.key === 'Enter' && handleSave(c.code)}
                                  className="flex-1 text-xs px-3 py-1.5 bg-background border border-border rounded-lg focus:border-assesi-blue focus:outline-none focus:ring-1 focus:ring-assesi-blue/30 placeholder:text-muted-foreground/50"
                                />
                                <button
                                  onClick={() => handleSave(c.code)}
                                  disabled={isSaving || !editingCriteria[c.code]?.trim()}
                                  className="text-xs px-3 py-1.5 bg-assesi-green hover:bg-assesi-green/80 text-white font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed relative overflow-hidden before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.5)_50%,transparent_75%,transparent_100%)] before:bg-[length:250%_250%,100%_100%] before:bg-[position:200%_0,0_0] before:bg-no-repeat before:transition-[background-position_0s_ease] before:duration-1000 hover:before:bg-[position:-100%_0,0_0] transition-colors"
                                >
                                  {isSaving ? '...' : 'Salvar'}
                                </button>
                                {(mapping || editingCriteria[c.code]) && (
                                  <button
                                    onClick={() => setEditingCriteria(prev => {
                                      const next = { ...prev }
                                      delete next[c.code]
                                      return next
                                    })}
                                    className="text-xs px-2 py-1.5 text-muted-foreground hover:text-foreground transition-colors"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Feedback */}
                            {fb && (
                              <p className={`text-xs mt-1 ${fb.type === 'success' ? 'text-assesi-green' : 'text-red-400'}`}>
                                {fb.message}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
