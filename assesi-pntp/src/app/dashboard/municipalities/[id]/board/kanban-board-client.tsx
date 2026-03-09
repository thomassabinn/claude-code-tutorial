'use client'

import { useState, useTransition } from 'react'
import { updateCardStatus, addComment } from './board-actions'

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

const COLUMNS = [
  { key: 'pending' as const, label: 'Pendente', icon: '❌', color: 'border-red-500/30', headerBg: 'bg-red-500/10', textColor: 'text-red-400' },
  { key: 'in_progress' as const, label: 'Em Correção', icon: '🔧', color: 'border-yellow-500/30', headerBg: 'bg-yellow-500/10', textColor: 'text-yellow-400' },
  { key: 'fixed' as const, label: 'Corrigido', icon: '✅', color: 'border-green-500/30', headerBg: 'bg-green-500/10', textColor: 'text-green-400' },
  { key: 'verified' as const, label: 'Verificado', icon: '✔️', color: 'border-blue-500/30', headerBg: 'bg-blue-500/10', textColor: 'text-blue-400' },
]

const classificationBadge: Record<string, { label: string; color: string }> = {
  essential: { label: 'Essencial', color: 'bg-red-400/15 text-red-400 border-red-400/20' },
  mandatory: { label: 'Obrigatório', color: 'bg-yellow-400/15 text-yellow-400 border-yellow-400/20' },
  recommended: { label: 'Recomendado', color: 'bg-green-400/15 text-green-400 border-green-400/20' },
}

export function KanbanBoardClient({ cards: initialCards, municipalityId, userId, userRole }: Props) {
  const [cards, setCards] = useState(initialCards)
  const [draggedCard, setDraggedCard] = useState<string | null>(null)
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [isPending, startTransition] = useTransition()
  const [commentText, setCommentText] = useState('')

  const handleDragStart = (cardId: string) => {
    setDraggedCard(cardId)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleDrop = (e: React.DragEvent, targetStatus: Card['status']) => {
    e.preventDefault()
    if (!draggedCard) return

    const card = cards.find(c => c.id === draggedCard)
    if (!card || card.status === targetStatus) {
      setDraggedCard(null)
      return
    }

    // Optimistic update
    setCards(prev => prev.map(c =>
      c.id === draggedCard ? { ...c, status: targetStatus } : c
    ))
    setDraggedCard(null)

    // Server update
    startTransition(async () => {
      const result = await updateCardStatus(draggedCard, targetStatus, userId)
      if (result?.error) {
        // Revert on error
        setCards(prev => prev.map(c =>
          c.id === draggedCard ? { ...c, status: card.status } : c
        ))
      }
    })
  }

  const handleMoveCard = (cardId: string, newStatus: Card['status']) => {
    const card = cards.find(c => c.id === cardId)
    if (!card || card.status === newStatus) return

    setCards(prev => prev.map(c => c.id === cardId ? { ...c, status: newStatus } : c))
    if (selectedCard?.id === cardId) {
      setSelectedCard({ ...selectedCard, status: newStatus })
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
      // Update count optimistically
      setCards(prev => prev.map(c =>
        c.id === selectedCard.id ? { ...c, commentCount: c.commentCount + 1 } : c
      ))
      setSelectedCard(prev => prev ? { ...prev, commentCount: prev.commentCount + 1 } : null)
    })
  }

  return (
    <>
      {/* Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {COLUMNS.map(col => {
          const colCards = cards.filter(c => c.status === col.key)
          return (
            <div
              key={col.key}
              className={`bg-card/50 rounded-2xl border ${col.color} min-h-[400px]`}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.key)}
            >
              {/* Column header */}
              <div className={`${col.headerBg} rounded-t-2xl px-4 py-3 flex items-center justify-between`}>
                <div className="flex items-center gap-2">
                  <span className="text-lg">{col.icon}</span>
                  <h3 className={`text-sm font-bold uppercase tracking-wider ${col.textColor}`}>
                    {col.label}
                  </h3>
                </div>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.headerBg} ${col.textColor}`}>
                  {colCards.length}
                </span>
              </div>

              {/* Cards */}
              <div className="p-3 space-y-2">
                {colCards.map(card => {
                  const badge = classificationBadge[card.classification] || classificationBadge.recommended
                  return (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={() => handleDragStart(card.id)}
                      onClick={() => setSelectedCard(card)}
                      className={`bg-card rounded-xl border border-border/50 p-3 cursor-pointer hover:border-border transition-all duration-200 hover:shadow-md ${
                        draggedCard === card.id ? 'opacity-40 scale-95' : ''
                      }`}
                    >
                      {/* Code + badge */}
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-sm font-mono font-bold">{card.criteriaCode}</span>
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${badge.color}`}>
                          {badge.label}
                        </span>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                        {card.criteriaDescription}
                      </p>

                      {/* Dimension */}
                      <p className="text-[10px] text-muted-foreground/60 mb-2">
                        {card.dimension}
                      </p>

                      {/* Bottom indicators */}
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                        {card.screenshotUrl && (
                          <span className="flex items-center gap-1" title="Screenshot disponível">
                            📸
                          </span>
                        )}
                        <span className="flex items-center gap-1" title={`${card.commentCount} comentários`}>
                          💬 {card.commentCount}
                        </span>
                        {card.videoUrl && (
                          <span className="flex items-center gap-1" title="Tutorial disponível">
                            🎬
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}

                {colCards.length === 0 && (
                  <div className="py-8 text-center">
                    <p className="text-xs text-muted-foreground/40">
                      {col.key === 'pending' ? 'Nenhum critério pendente' :
                       col.key === 'verified' ? 'Nenhum verificado ainda' :
                       'Arraste cards para cá'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Card Detail Modal */}
      {selectedCard && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedCard(null)}>
          <div className="bg-card rounded-2xl border border-border/50 w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            {/* Modal header */}
            <div className="sticky top-0 bg-card/95 backdrop-blur-sm border-b border-border/30 px-5 py-3 flex items-center justify-between rounded-t-2xl">
              <div className="flex items-center gap-2">
                <span className="text-lg font-mono font-bold">{selectedCard.criteriaCode}</span>
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                  (classificationBadge[selectedCard.classification] || classificationBadge.recommended).color
                }`}>
                  {(classificationBadge[selectedCard.classification] || classificationBadge.recommended).label}
                </span>
              </div>
              <button
                onClick={() => setSelectedCard(null)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Description */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Descrição</h4>
                <p className="text-sm">{selectedCard.criteriaDescription}</p>
                <p className="text-xs text-muted-foreground/60 mt-1">{selectedCard.dimension}</p>
              </div>

              {/* Status actions */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Mover para</h4>
                <div className="flex flex-wrap gap-2">
                  {COLUMNS.filter(c => c.key !== selectedCard.status).map(col => (
                    <button
                      key={col.key}
                      onClick={() => handleMoveCard(selectedCard.id, col.key)}
                      disabled={isPending}
                      className={`text-xs px-3 py-1.5 rounded-lg border ${col.color} ${col.textColor} hover:bg-accent/30 transition-colors disabled:opacity-50`}
                    >
                      {col.icon} {col.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Screenshot */}
              {selectedCard.screenshotUrl && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Evidência</h4>
                  <div className="rounded-lg overflow-hidden border border-border/30">
                    <img src={selectedCard.screenshotUrl} alt="Evidência" className="w-full" />
                  </div>
                </div>
              )}

              {/* Video tutorial */}
              {selectedCard.videoUrl ? (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Tutorial</h4>
                  <a
                    href={selectedCard.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-assesi-blue hover:text-assesi-blue/80 transition-colors"
                  >
                    🎬 Assistir tutorial no YouTube ↗
                  </a>
                </div>
              ) : (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Tutorial</h4>
                  <p className="text-xs text-muted-foreground/60">📹 Em breve — tutorial em preparação</p>
                </div>
              )}

              {/* Comments */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Comentários ({selectedCard.commentCount})
                </h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                    placeholder="Escreva um comentário..."
                    className="flex-1 text-xs px-3 py-2 bg-background border border-border rounded-lg focus:border-assesi-blue focus:outline-none focus:ring-1 focus:ring-assesi-blue/30 placeholder:text-muted-foreground/50"
                  />
                  <button
                    onClick={handleAddComment}
                    disabled={isPending || !commentText.trim()}
                    className="text-xs px-3 py-2 bg-assesi-blue hover:bg-assesi-blue/90 text-white font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
