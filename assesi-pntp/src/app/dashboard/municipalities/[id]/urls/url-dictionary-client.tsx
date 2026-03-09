'use client'

import { useState, useTransition } from 'react'
import { saveUrlMapping, deleteUrlMapping } from './actions'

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

type Props = {
  municipalityId: string
  dimensions: Record<string, Criterion[]>
  urlMap: Record<string, UrlMapping>
  entityType: string
}

const classificationBadge: Record<string, { label: string; color: string; bg: string }> = {
  essential: { label: 'Essencial', color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
  mandatory: { label: 'Obrigatório', color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/20' },
  recommended: { label: 'Recomendado', color: 'text-green-400', bg: 'bg-green-400/10 border-green-400/20' },
}

export function UrlDictionaryClient({ municipalityId, dimensions, urlMap, entityType }: Props) {
  const [expandedDimensions, setExpandedDimensions] = useState<Record<string, boolean>>({})
  const [editingCriteria, setEditingCriteria] = useState<Record<string, string>>({})
  const [localUrlMap, setLocalUrlMap] = useState(urlMap)
  const [isPending, startTransition] = useTransition()
  const [savingCodes, setSavingCodes] = useState<Set<string>>(new Set())
  const [feedback, setFeedback] = useState<Record<string, { type: 'success' | 'error'; message: string }>>({})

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

  const dimensionOrder = Object.entries(dimensions).sort((a, b) => {
    const codeA = a[1][0]?.code || '0'
    const codeB = b[1][0]?.code || '0'
    return parseFloat(codeA) - parseFloat(codeB)
  })

  return (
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
                                className="text-xs px-3 py-1.5 bg-assesi-green hover:bg-assesi-green/90 text-white font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
  )
}
