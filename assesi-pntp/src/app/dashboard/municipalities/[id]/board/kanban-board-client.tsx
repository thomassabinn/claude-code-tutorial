'use client'

import { useState, useTransition, useRef } from 'react'
import type { DragStartEvent, DragEndEvent } from '@dnd-kit/core'
import { GripVertical, X, Image, MessageCircle, Video, ArrowRight } from 'lucide-react'
import { updateCardStatus, addComment } from './board-actions'
import {
  Kanban,
  KanbanBoard,
  KanbanColumn,
  KanbanColumnContent,
  KanbanColumnHandle,
  KanbanItem,
  KanbanItemHandle,
  KanbanOverlay,
} from '@/components/ui/kanban'
import { Badge } from '@/components/ui/badge-2'

type Card = {
  id: string
  status: 'pending' | 'in_progress' | 'fixed' | 'verified'
  notes: string | null
  criteriaCode: string
  criteriaDescription: string
  classification: string
  dimension: string
  videoUrl: string | null
  screenshotUrl: string | null
  commentCount: number
  criteriaId: string
}

type Props = {
  cards: Card[]
  municipalityId: string
  userId: string
  userRole: string
}

type ColumnKey = 'pending' | 'in_progress' | 'fixed' | 'verified'
type Columns = Record<ColumnKey, Card[]>

const COLUMN_ORDER: ColumnKey[] = ['pending', 'in_progress', 'fixed', 'verified']

const COLUMN_CONFIG: Record<ColumnKey, {
  label: string
  accent: string
  headerText: string
  emptyText: string
  borderColor: string
  badgeClass: string
}> = {
  pending: {
    label: 'Pendente',
    accent: 'bg-red-500/10',
    headerText: 'text-red-400',
    emptyText: 'Nenhum critério pendente',
    borderColor: 'border-t-red-500/60',
    badgeClass: 'bg-red-500/10 text-red-400 border-red-500/20',
  },
  in_progress: {
    label: 'Em Correção',
    accent: 'bg-yellow-500/10',
    headerText: 'text-yellow-400',
    emptyText: 'Arraste cards para cá',
    borderColor: 'border-t-yellow-500/60',
    badgeClass: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  },
  fixed: {
    label: 'Corrigido',
    accent: 'bg-green-500/10',
    headerText: 'text-green-400',
    emptyText: 'Arraste cards para cá',
    borderColor: 'border-t-green-500/60',
    badgeClass: 'bg-green-500/10 text-green-400 border-green-500/20',
  },
  verified: {
    label: 'Verificado',
    accent: 'bg-blue-500/10',
    headerText: 'text-blue-400',
    emptyText: 'Nenhum verificado ainda',
    borderColor: 'border-t-blue-500/60',
    badgeClass: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  },
}

const CLASSIFICATION_BADGE: Record<string, { label: string; variant: 'destructive' | 'warning' | 'success' }> = {
  essential: { label: 'Essencial', variant: 'destructive' },
  mandatory: { label: 'Obrigatório', variant: 'warning' },
  recommended: { label: 'Recomendado', variant: 'success' },
}

function groupCardsByStatus(cards: Card[]): Columns {
  const groups: Columns = { pending: [], in_progress: [], fixed: [], verified: [] }
  for (const card of cards) {
    groups[card.status]?.push(card)
  }
  return groups
}

export function KanbanBoardClient({ cards: initialCards, municipalityId: _municipalityId, userId, userRole: _userRole }: Props) {
  const [columns, setColumns] = useState<Columns>(() => groupCardsByStatus(initialCards))
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [isPending, startTransition] = useTransition()
  const [commentText, setCommentText] = useState('')

  // Track the latest columns synchronously so drag callbacks always see up-to-date data
  const columnsRef = useRef(columns)
  const handleColumnsChange = (newCols: Record<string, Card[]>) => {
    columnsRef.current = newCols as Columns
    setColumns(newCols as Columns)
  }

  // Record the card's original status at drag start
  const dragRef = useRef<{ id: string; originalStatus: ColumnKey } | null>(null)

  const handleDragStart = (event: DragStartEvent) => {
    const id = event.active.id as string
    const originalStatus = COLUMN_ORDER.find(k => columnsRef.current[k].some(c => c.id === id))
    if (originalStatus) dragRef.current = { id, originalStatus }
  }

  const handleDragEnd = (_event: DragEndEvent) => {
    const dragged = dragRef.current
    dragRef.current = null
    if (!dragged) return

    // columnsRef.current reflects all intermediate drag-over updates
    const newStatus = COLUMN_ORDER.find(k => columnsRef.current[k].some(c => c.id === dragged.id))
    if (!newStatus || newStatus === dragged.originalStatus) return

    startTransition(async () => {
      await updateCardStatus(dragged.id, newStatus, userId)
    })
  }

  const handleMoveCard = (cardId: string, newStatus: ColumnKey) => {
    let fromStatus: ColumnKey | null = null
    for (const key of COLUMN_ORDER) {
      if (columns[key].some(c => c.id === cardId)) { fromStatus = key; break }
    }
    if (!fromStatus || fromStatus === newStatus) return

    const oldStatus = fromStatus
    setColumns(prev => {
      const card = prev[oldStatus].find(c => c.id === cardId)
      if (!card) return prev
      return {
        ...prev,
        [oldStatus]: prev[oldStatus].filter(c => c.id !== cardId),
        [newStatus]: [...prev[newStatus], { ...card, status: newStatus }],
      }
    })
    if (selectedCard?.id === cardId) {
      setSelectedCard(prev => prev ? { ...prev, status: newStatus } : null)
    }
    startTransition(async () => {
      await updateCardStatus(cardId, newStatus, userId)
    })
  }

  const handleAddComment = () => {
    if (!selectedCard || !commentText.trim()) return
    startTransition(async () => {
      await addComment(selectedCard.id, userId, commentText.trim())
      setCommentText('')
      setColumns(prev => {
        const updated = { ...prev }
        for (const key of COLUMN_ORDER) {
          updated[key] = prev[key].map(c =>
            c.id === selectedCard.id ? { ...c, commentCount: c.commentCount + 1 } : c
          )
        }
        return updated
      })
      setSelectedCard(prev => prev ? { ...prev, commentCount: prev.commentCount + 1 } : null)
    })
  }

  return (
    <>
      <Kanban
        value={columns}
        onValueChange={handleColumnsChange}
        getItemValue={(card) => card.id}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <KanbanBoard className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {COLUMN_ORDER.map(colKey => {
            const col = COLUMN_CONFIG[colKey]
            const colCards = columns[colKey]
            return (
              <KanbanColumn
                key={colKey}
                value={colKey}
                className={`rounded-xl border border-white/5 border-t-2 ${col.borderColor} bg-[#111111] flex flex-col overflow-hidden`}
              >
                {/* Column header */}
                <div className={`px-3 py-2.5 flex items-center justify-between ${col.accent}`}>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold uppercase tracking-widest ${col.headerText}`}>
                      {col.label}
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${col.badgeClass}`}>
                      {colCards.length}
                    </span>
                  </div>
                  <KanbanColumnHandle
                    className="p-1 rounded hover:bg-white/5 transition-colors"
                    cursor
                  >
                    <GripVertical className="size-3.5 text-muted-foreground/40" />
                  </KanbanColumnHandle>
                </div>

                {/* Cards */}
                <KanbanColumnContent value={colKey} className="p-2 gap-2 flex-1">
                  {colCards.map(card => {
                    const classBadge = CLASSIFICATION_BADGE[card.classification] ?? CLASSIFICATION_BADGE.recommended
                    return (
                      <KanbanItem key={card.id} value={card.id}>
                        <KanbanItemHandle asChild cursor>
                          <div
                            onClick={() => setSelectedCard(card)}
                            className="group/card bg-[#1A1A1A] border border-white/[0.06] rounded-lg p-3
                              hover:border-white/[0.12] hover:bg-[#1E1E1E] transition-all duration-150"
                          >
                          <div className="flex items-start gap-2">
                            {/* Visual grip indicator (not functional handle) */}
                            <GripVertical className="size-3.5 mt-0.5 shrink-0 text-muted-foreground/20 group-hover/card:text-muted-foreground/40 transition-colors" />

                            <div className="flex-1 min-w-0">
                              {/* Code + badge */}
                              <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                                <span className="text-[11px] font-mono font-bold text-foreground/80">
                                  {card.criteriaCode}
                                </span>
                                <Badge
                                  variant={classBadge.variant}
                                  appearance="outline"
                                  size="xs"
                                  className="shrink-0"
                                >
                                  {classBadge.label}
                                </Badge>
                              </div>

                              {/* Description */}
                              <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2 mb-1.5">
                                {card.criteriaDescription}
                              </p>

                              {/* Dimension */}
                              <p className="text-[10px] text-muted-foreground/40 mb-2 truncate">
                                {card.dimension}
                              </p>

                              {/* Bottom indicators */}
                              <div className="flex items-center gap-3 text-[10px] text-muted-foreground/40">
                                {card.screenshotUrl && (
                                  <span className="flex items-center gap-1">
                                    <Image className="size-3" />
                                  </span>
                                )}
                                <span className="flex items-center gap-1">
                                  <MessageCircle className="size-3" />
                                  {card.commentCount}
                                </span>
                                {card.videoUrl && (
                                  <span className="flex items-center gap-1">
                                    <Video className="size-3" />
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          </div>
                        </KanbanItemHandle>
                      </KanbanItem>
                    )
                  })}

                  {colCards.length === 0 && (
                    <div className="flex-1 flex items-center justify-center py-12">
                      <p className="text-[11px] text-muted-foreground/25 text-center">
                        {col.emptyText}
                      </p>
                    </div>
                  )}
                </KanbanColumnContent>
              </KanbanColumn>
            )
          })}
        </KanbanBoard>

        <KanbanOverlay>
          <div className="rounded-lg border border-white/10 bg-[#1A1A1A]/80 size-full shadow-2xl shadow-black/50 backdrop-blur-sm" />
        </KanbanOverlay>
      </Kanban>

      {/* Card Detail Modal */}
      {selectedCard && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedCard(null)}
        >
          <div
            className="bg-[#111111] border border-white/[0.08] rounded-2xl w-full max-w-lg max-h-[82vh] overflow-y-auto shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className="sticky top-0 bg-[#111111]/95 backdrop-blur-sm border-b border-white/[0.06] px-5 py-3.5 flex items-center justify-between rounded-t-2xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-base font-mono font-bold text-foreground/90 shrink-0">
                  {selectedCard.criteriaCode}
                </span>
                <Badge
                  variant={(CLASSIFICATION_BADGE[selectedCard.classification] ?? CLASSIFICATION_BADGE.recommended).variant}
                  appearance="outline"
                  size="sm"
                  className="shrink-0"
                >
                  {(CLASSIFICATION_BADGE[selectedCard.classification] ?? CLASSIFICATION_BADGE.recommended).label}
                </Badge>
              </div>
              <button
                onClick={() => setSelectedCard(null)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors shrink-0"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Description */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-1.5">
                  Descrição
                </p>
                <p className="text-sm leading-relaxed">{selectedCard.criteriaDescription}</p>
                <p className="text-xs text-muted-foreground/50 mt-1">{selectedCard.dimension}</p>
              </div>

              {/* Move actions */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-2">
                  Mover para
                </p>
                <div className="flex flex-wrap gap-2">
                  {COLUMN_ORDER.filter(k => k !== selectedCard.status).map(colKey => {
                    const col = COLUMN_CONFIG[colKey]
                    return (
                      <button
                        key={colKey}
                        onClick={() => handleMoveCard(selectedCard.id, colKey)}
                        disabled={isPending}
                        className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border
                          ${col.badgeClass} hover:brightness-125 transition-all disabled:opacity-40`}
                      >
                        <ArrowRight className="size-3" />
                        {col.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Screenshot */}
              {selectedCard.screenshotUrl && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-2">
                    Evidência
                  </p>
                  <div className="rounded-lg overflow-hidden border border-white/[0.06]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={selectedCard.screenshotUrl} alt="Evidência" className="w-full" />
                  </div>
                </div>
              )}

              {/* Video tutorial */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-2">
                  Tutorial
                </p>
                {selectedCard.videoUrl ? (
                  <a
                    href={selectedCard.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-assesi-blue hover:text-assesi-blue/80 transition-colors"
                  >
                    <Video className="size-4" />
                    Assistir tutorial no YouTube
                    <ArrowRight className="size-3 rotate-[-45deg]" />
                  </a>
                ) : (
                  <p className="text-xs text-muted-foreground/40">Tutorial em preparação</p>
                )}
              </div>

              {/* Comments */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-2">
                  Comentários ({selectedCard.commentCount})
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                    placeholder="Escreva um comentário..."
                    className="flex-1 text-xs px-3 py-2 bg-[#0D0D0D] border border-white/[0.08] rounded-lg
                      focus:border-assesi-blue/50 focus:outline-none focus:ring-1 focus:ring-assesi-blue/20
                      placeholder:text-muted-foreground/30 text-foreground"
                  />
                  <button
                    onClick={handleAddComment}
                    disabled={isPending || !commentText.trim()}
                    className="text-xs px-3 py-2 bg-assesi-blue hover:bg-assesi-blue/90 text-white font-medium
                      rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
                  >
                    Enviar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
