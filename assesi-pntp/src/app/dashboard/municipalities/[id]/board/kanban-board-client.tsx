'use client'

import { useState, useTransition, useRef, useEffect, useCallback, useMemo } from 'react'
import type { DragStartEvent, DragEndEvent, UniqueIdentifier } from '@dnd-kit/core'
import {
  GripVertical, X, ImageIcon, MessageCircle, Video, ArrowRight, Clock, User,
  ChevronDown, ChevronRight, Send, Activity, Filter, Search, Undo2,
  ChevronsRight, UserCheck, PanelRightOpen, LayoutList, LayoutGrid,
  Keyboard,
} from 'lucide-react'
import { toast } from 'sonner'
import { updateCardStatus, addComment, fetchCardComments, fetchCardActivity, assignCard } from './board-actions'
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
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'

// --- Types ---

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
  assignedTo: string | null
  assigneeName: string | null
  assigneeAvatar: string | null
  createdAt: string
  fixedAt: string | null
  verifiedAt: string | null
}

type Member = {
  id: string
  name: string
  avatar: string | null
  role: string
}

type Comment = {
  id: string
  content: string
  createdAt: string
  authorId: string
  authorName: string
  authorAvatar: string | null
}

type ActivityItem = {
  id: string
  action: string
  details: Record<string, unknown> | null
  createdAt: string
  actorId: string
  actorName: string
  actorAvatar: string | null
}

type Props = {
  cards: Card[]
  municipalityId: string
  userId: string
  userRole: string
  members: Member[]
}

type ColumnKey = 'pending' | 'in_progress' | 'fixed' | 'verified'
type Columns = Record<ColumnKey, Card[]>

const COLUMN_ORDER: ColumnKey[] = ['pending', 'in_progress', 'fixed', 'verified']

const NEXT_STATUS: Record<ColumnKey, ColumnKey | null> = {
  pending: 'in_progress',
  in_progress: 'fixed',
  fixed: 'verified',
  verified: null,
}

const COLUMN_CONFIG: Record<ColumnKey, {
  label: string
  accent: string
  headerBg: string
  headerText: string
  emptyText: string
  borderColor: string
  dotColor: string
  glowColor: string
  dropZoneBorder: string
}> = {
  pending: {
    label: 'Pendente',
    accent: 'text-red-400',
    headerBg: 'bg-red-500/[0.06]',
    headerText: 'text-red-400',
    emptyText: 'Nenhum criterio pendente',
    borderColor: 'border-t-red-500/50',
    dotColor: 'bg-red-500',
    glowColor: 'shadow-red-500/20',
    dropZoneBorder: 'border-red-500/20',
  },
  in_progress: {
    label: 'Em Correcao',
    accent: 'text-yellow-400',
    headerBg: 'bg-yellow-500/[0.06]',
    headerText: 'text-yellow-400',
    emptyText: 'Arraste cards para ca',
    borderColor: 'border-t-yellow-500/50',
    dotColor: 'bg-yellow-500',
    glowColor: 'shadow-yellow-500/20',
    dropZoneBorder: 'border-yellow-500/20',
  },
  fixed: {
    label: 'Corrigido',
    accent: 'text-green-400',
    headerBg: 'bg-green-500/[0.06]',
    headerText: 'text-green-400',
    emptyText: 'Arraste cards para ca',
    borderColor: 'border-t-green-500/50',
    dotColor: 'bg-green-500',
    glowColor: 'shadow-green-500/20',
    dropZoneBorder: 'border-green-500/20',
  },
  verified: {
    label: 'Verificado',
    accent: 'text-blue-400',
    headerBg: 'bg-blue-500/[0.06]',
    headerText: 'text-blue-400',
    emptyText: 'Nenhum verificado ainda',
    borderColor: 'border-t-blue-500/50',
    dotColor: 'bg-blue-500',
    glowColor: 'shadow-blue-500/20',
    dropZoneBorder: 'border-blue-500/20',
  },
}

const CLASSIFICATION_BADGE: Record<string, { label: string; variant: 'destructive' | 'warning' | 'success' }> = {
  essential: { label: 'Essencial', variant: 'destructive' },
  mandatory: { label: 'Obrigatorio', variant: 'warning' },
  recommended: { label: 'Recomendado', variant: 'success' },
}

// --- Helpers ---

function groupCardsByStatus(cards: Card[]): Columns {
  const groups: Columns = { pending: [], in_progress: [], fixed: [], verified: [] }
  for (const card of cards) {
    groups[card.status]?.push(card)
  }
  return groups
}

function timeAgo(dateStr: string): string {
  const now = new Date()
  const date = new Date(dateStr)
  const diffMs = now.getTime() - date.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'agora'
  if (mins < 60) return `${mins}min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d`
  const months = Math.floor(days / 30)
  return `${months}m`
}

function activityLabel(action: string, details: Record<string, unknown> | null): string {
  const STATUS_MAP: Record<string, string> = {
    pending: 'Pendente',
    in_progress: 'Em Correcao',
    fixed: 'Corrigido',
    verified: 'Verificado',
  }
  if (action.startsWith('moved_to_')) {
    const status = action.replace('moved_to_', '')
    return `moveu para "${STATUS_MAP[status] || status}"`
  }
  if (action === 'commented') {
    const preview = details?.content_preview as string
    return preview ? `comentou: "${preview}"` : 'adicionou um comentario'
  }
  if (action === 'assigned') return 'atribuiu o card'
  if (action === 'unassigned') return 'removeu a atribuicao'
  return action
}

// --- Card Component (extracted for reuse in overlay) ---

function CardContent({
  card,
  onQuickMove,
  onQuickAssign,
  onClick,
  showQuickActions = true,
}: {
  card: Card
  onQuickMove?: (cardId: string, newStatus: ColumnKey) => void
  onQuickAssign?: (cardId: string) => void
  onClick?: () => void
  showQuickActions?: boolean
}) {
  const classBadge = CLASSIFICATION_BADGE[card.classification] ?? CLASSIFICATION_BADGE.recommended
  const nextStatus = NEXT_STATUS[card.status]

  return (
    <div
      onClick={onClick}
      className="group/card rounded-lg border border-white/[0.05] bg-background p-3 relative
        hover:border-white/[0.12] hover:bg-white/[0.02] transition-all duration-150 shadow-xs"
    >
      {/* Screenshot thumbnail */}
      {card.screenshotUrl && (
        <div className="h-12 -mx-3 -mt-3 mb-2.5 rounded-t-[7px] overflow-hidden bg-white/[0.03]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={card.screenshotUrl}
            alt=""
            className="w-full h-full object-cover opacity-80 group-hover/card:opacity-100 transition-opacity"
          />
        </div>
      )}

      <div className="flex flex-col gap-2">
        {/* Title row */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-mono font-bold text-foreground/90 line-clamp-1">
            {card.criteriaCode}
          </span>
          <Badge
            variant={classBadge.variant}
            appearance="outline"
            size="xs"
            className="shrink-0 pointer-events-none capitalize"
          >
            {classBadge.label}
          </Badge>
        </div>

        {/* Description */}
        <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
          {card.criteriaDescription}
        </p>

        {/* Dimension tag */}
        {card.dimension && (
          <span className="text-[10px] text-muted-foreground/30 uppercase tracking-wider line-clamp-1">
            {card.dimension}
          </span>
        )}

        {/* Bottom row: assignee + metadata */}
        <div className="flex items-center justify-between text-muted-foreground/50 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            {card.assigneeName ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <Avatar className="size-4">
                  {card.assigneeAvatar && <AvatarImage src={card.assigneeAvatar} />}
                  <AvatarFallback className="text-[7px]">
                    {card.assigneeName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="line-clamp-1 text-muted-foreground/60">{card.assigneeName.split(' ')[0]}</span>
              </div>
            ) : (
              <span className="flex items-center gap-1 text-muted-foreground/20">
                <User className="size-3" />
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {card.commentCount > 0 && (
              <span className="flex items-center gap-0.5">
                <MessageCircle className="size-3" />
                {card.commentCount}
              </span>
            )}
            {card.videoUrl && <Video className="size-3" />}
            <span className="flex items-center gap-0.5 tabular-nums">
              <Clock className="size-3" />
              {timeAgo(card.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {/* Quick actions on hover */}
      {showQuickActions && (
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
          {nextStatus && onQuickMove && (
            <button
              onClick={(e) => { e.stopPropagation(); onQuickMove(card.id, nextStatus) }}
              title={`Mover para ${COLUMN_CONFIG[nextStatus].label}`}
              className="p-1 rounded-md bg-background/90 border border-white/[0.08] backdrop-blur-sm
                hover:bg-white/[0.08] hover:border-white/[0.15] transition-all text-muted-foreground hover:text-foreground"
            >
              <ChevronsRight className="size-3.5" />
            </button>
          )}
          {!card.assignedTo && onQuickAssign && (
            <button
              onClick={(e) => { e.stopPropagation(); onQuickAssign(card.id) }}
              title="Atribuir a mim"
              className="p-1 rounded-md bg-background/90 border border-white/[0.08] backdrop-blur-sm
                hover:bg-white/[0.08] hover:border-white/[0.15] transition-all text-muted-foreground hover:text-foreground"
            >
              <UserCheck className="size-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// --- Main Board ---

export function KanbanBoardClient({ cards: initialCards, municipalityId: _municipalityId, userId, userRole: _userRole, members }: Props) {
  const [columns, setColumns] = useState<Columns>(() => groupCardsByStatus(initialCards))
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [isPending, startTransition] = useTransition()
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board')

  // Side panel state
  const [commentText, setCommentText] = useState('')
  const [comments, setComments] = useState<Comment[]>([])
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [showAssignMenu, setShowAssignMenu] = useState(false)
  const [activeModalTab, setActiveModalTab] = useState<'comments' | 'activity'>('comments')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [filterDimension, setFilterDimension] = useState<string>('')
  const [filterClassification, setFilterClassification] = useState<string>('')
  const [showFilters, setShowFilters] = useState(false)

  // Collapsed columns
  const [collapsedColumns, setCollapsedColumns] = useState<Set<ColumnKey>>(new Set())

  // Drag state for overlay
  const [draggedCardId, setDraggedCardId] = useState<UniqueIdentifier | null>(null)

  // All cards flat for filter options
  const allCards = COLUMN_ORDER.flatMap(k => columns[k])
  const dimensions = [...new Set(allCards.map(c => c.dimension).filter(Boolean))].sort()

  // Find dragged card for overlay
  const draggedCard = useMemo(() => {
    if (!draggedCardId) return null
    return allCards.find(c => c.id === draggedCardId) || null
  }, [draggedCardId, allCards])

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
    setDraggedCardId(id)
    const originalStatus = COLUMN_ORDER.find(k => columnsRef.current[k].some(c => c.id === id))
    if (originalStatus) dragRef.current = { id, originalStatus }
  }

  const handleDragEnd = (_event: DragEndEvent) => {
    setDraggedCardId(null)
    const dragged = dragRef.current
    dragRef.current = null
    if (!dragged) return

    const newStatus = COLUMN_ORDER.find(k => columnsRef.current[k].some(c => c.id === dragged.id))
    if (!newStatus || newStatus === dragged.originalStatus) return

    const card = allCards.find(c => c.id === dragged.id)
    const fromLabel = COLUMN_CONFIG[dragged.originalStatus].label
    const toLabel = COLUMN_CONFIG[newStatus].label

    // Toast with undo
    toast.success(
      `${card?.criteriaCode || 'Card'} movido para ${toLabel}`,
      {
        description: `De "${fromLabel}" para "${toLabel}"`,
        action: {
          label: 'Desfazer',
          onClick: () => handleMoveCard(dragged.id, dragged.originalStatus),
        },
        icon: <Undo2 className="size-4" />,
        duration: 5000,
      },
    )

    startTransition(async () => {
      await updateCardStatus(dragged.id, newStatus, userId)
    })
  }

  const handleMoveCard = useCallback((cardId: string, newStatus: ColumnKey) => {
    let fromStatus: ColumnKey | null = null
    const currentCols = columnsRef.current
    for (const key of COLUMN_ORDER) {
      if (currentCols[key].some(c => c.id === cardId)) { fromStatus = key; break }
    }
    if (!fromStatus || fromStatus === newStatus) return

    const oldStatus = fromStatus
    const card = currentCols[oldStatus].find(c => c.id === cardId)

    setColumns(prev => {
      const found = prev[oldStatus].find(c => c.id === cardId)
      if (!found) return prev
      const updated = {
        ...prev,
        [oldStatus]: prev[oldStatus].filter(c => c.id !== cardId),
        [newStatus]: [...prev[newStatus], { ...found, status: newStatus }],
      }
      columnsRef.current = updated
      return updated
    })

    if (selectedCard?.id === cardId) {
      setSelectedCard(prev => prev ? { ...prev, status: newStatus } : null)
    }

    // Toast for quick moves (not drag)
    const fromLabel = COLUMN_CONFIG[oldStatus].label
    const toLabel = COLUMN_CONFIG[newStatus].label
    toast.success(
      `${card?.criteriaCode || 'Card'} movido para ${toLabel}`,
      {
        description: `De "${fromLabel}" para "${toLabel}"`,
        action: {
          label: 'Desfazer',
          onClick: () => handleMoveCard(cardId, oldStatus),
        },
        icon: <Undo2 className="size-4" />,
        duration: 5000,
      },
    )

    startTransition(async () => {
      await updateCardStatus(cardId, newStatus, userId)
    })
  }, [selectedCard?.id, userId])

  const handleQuickAssign = useCallback((cardId: string) => {
    const member = members.find(m => m.id === userId)
    if (!member) return

    setColumns(prev => {
      const updated = { ...prev }
      for (const key of COLUMN_ORDER) {
        updated[key] = prev[key].map(c =>
          c.id === cardId
            ? { ...c, assignedTo: userId, assigneeName: member.name, assigneeAvatar: member.avatar }
            : c
        )
      }
      columnsRef.current = updated
      return updated
    })

    toast.success('Card atribuido a voce')

    startTransition(async () => {
      await assignCard(cardId, userId)
    })
  }, [members, userId])

  const handleAddComment = () => {
    if (!selectedCard || !commentText.trim()) return
    const text = commentText.trim()
    setCommentText('')

    const optimisticComment: Comment = {
      id: `temp-${Date.now()}`,
      content: text,
      createdAt: new Date().toISOString(),
      authorId: userId,
      authorName: members.find(m => m.id === userId)?.name || 'Voce',
      authorAvatar: members.find(m => m.id === userId)?.avatar || null,
    }
    setComments(prev => [...prev, optimisticComment])

    setColumns(prev => {
      const updated = { ...prev }
      for (const key of COLUMN_ORDER) {
        updated[key] = prev[key].map(c =>
          c.id === selectedCard.id ? { ...c, commentCount: c.commentCount + 1 } : c
        )
      }
      columnsRef.current = updated
      return updated
    })
    setSelectedCard(prev => prev ? { ...prev, commentCount: prev.commentCount + 1 } : null)

    startTransition(async () => {
      await addComment(selectedCard.id, userId, text)
    })
  }

  const handleAssign = (memberId: string | null) => {
    if (!selectedCard) return
    setShowAssignMenu(false)
    const member = members.find(m => m.id === memberId)

    setColumns(prev => {
      const updated = { ...prev }
      for (const key of COLUMN_ORDER) {
        updated[key] = prev[key].map(c =>
          c.id === selectedCard.id
            ? { ...c, assignedTo: memberId, assigneeName: member?.name || null, assigneeAvatar: member?.avatar || null }
            : c
        )
      }
      columnsRef.current = updated
      return updated
    })
    setSelectedCard(prev => prev
      ? { ...prev, assignedTo: memberId, assigneeName: member?.name || null, assigneeAvatar: member?.avatar || null }
      : null
    )

    startTransition(async () => {
      await assignCard(selectedCard.id, memberId)
    })
  }

  // Load comments and activity when panel opens
  const loadCardDetails = useCallback(async (cardId: string) => {
    setLoadingComments(true)
    const [commentsResult, activityResult] = await Promise.all([
      fetchCardComments(cardId),
      fetchCardActivity(cardId),
    ])
    setComments(commentsResult.comments)
    setActivities(activityResult.activities)
    setLoadingComments(false)
  }, [])

  useEffect(() => {
    if (selectedCard) {
      loadCardDetails(selectedCard.id)
      setActiveModalTab('comments')
      setShowAssignMenu(false)
    } else {
      setComments([])
      setActivities([])
    }
  }, [selectedCard?.id, loadCardDetails, selectedCard])

  // Scroll to bottom of comments
  const commentsEndRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (commentsEndRef.current && activeModalTab === 'comments') {
      commentsEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [comments.length, activeModalTab])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Esc closes side panel
      if (e.key === 'Escape' && selectedCard) {
        e.preventDefault()
        setSelectedCard(null)
        return
      }
      // Don't handle shortcuts when typing in inputs
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      // 1-4 to move selected card
      if (selectedCard && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key) - 1
        const targetStatus = COLUMN_ORDER[idx]
        if (targetStatus && targetStatus !== selectedCard.status) {
          handleMoveCard(selectedCard.id, targetStatus)
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedCard, handleMoveCard])

  // Filter cards
  const filterCard = (card: Card): boolean => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      if (
        !card.criteriaCode.toLowerCase().includes(q) &&
        !card.criteriaDescription.toLowerCase().includes(q) &&
        !card.dimension.toLowerCase().includes(q)
      ) return false
    }
    if (filterDimension && card.dimension !== filterDimension) return false
    if (filterClassification && card.classification !== filterClassification) return false
    return true
  }

  const hasActiveFilters = searchQuery || filterDimension || filterClassification

  const toggleColumnCollapse = (colKey: ColumnKey) => {
    setCollapsedColumns(prev => {
      const next = new Set(prev)
      if (next.has(colKey)) next.delete(colKey)
      else next.add(colKey)
      return next
    })
  }

  // Group cards by dimension within a column
  const groupByDimension = (cards: Card[]): { dimension: string; cards: Card[] }[] => {
    const groups: Record<string, Card[]> = {}
    for (const card of cards) {
      const dim = card.dimension || 'Sem dimensao'
      if (!groups[dim]) groups[dim] = []
      groups[dim].push(card)
    }
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dimension, cards]) => ({ dimension, cards }))
  }

  // Column stats
  const getColumnStats = (colKey: ColumnKey) => {
    const cards = columns[colKey]
    const essential = cards.filter(c => c.classification === 'essential').length
    const mandatory = cards.filter(c => c.classification === 'mandatory').length
    return { total: cards.length, essential, mandatory }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="mb-3 flex items-center gap-3 shrink-0">
        {/* Search */}
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground/50" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Buscar criterio..."
            className="w-full text-sm pl-8 pr-3 py-1.5 bg-card border border-white/[0.06] rounded-lg
              focus:border-assesi-blue/50 focus:outline-none focus:ring-1 focus:ring-assesi-blue/20
              placeholder:text-muted-foreground/30 text-foreground"
          />
        </div>

        {/* Filter toggle */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors
            ${hasActiveFilters
              ? 'border-assesi-blue/30 bg-assesi-blue/10 text-assesi-blue'
              : 'border-white/[0.06] bg-card text-muted-foreground hover:text-foreground hover:bg-white/[0.04]'
            }`}
        >
          <Filter className="size-3" />
          Filtros
          {hasActiveFilters && (
            <span className="size-4 rounded-full bg-assesi-blue text-white text-[10px] flex items-center justify-center font-bold">
              {[searchQuery, filterDimension, filterClassification].filter(Boolean).length}
            </span>
          )}
        </button>

        {hasActiveFilters && (
          <button
            onClick={() => { setSearchQuery(''); setFilterDimension(''); setFilterClassification('') }}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Limpar
          </button>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Keyboard hint */}
        <div className="hidden lg:flex items-center gap-1.5 text-[10px] text-muted-foreground/30">
          <Keyboard className="size-3" />
          <span>1-4 mover</span>
          <span className="mx-1">|</span>
          <span>Esc fechar</span>
        </div>

        {/* View toggle */}
        <div className="flex items-center border border-white/[0.06] rounded-lg overflow-hidden">
          <button
            onClick={() => setViewMode('board')}
            className={`p-1.5 transition-colors ${viewMode === 'board' ? 'bg-white/[0.08] text-foreground' : 'text-muted-foreground/40 hover:text-muted-foreground'}`}
            title="Quadro"
          >
            <LayoutGrid className="size-3.5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-1.5 transition-colors ${viewMode === 'list' ? 'bg-white/[0.08] text-foreground' : 'text-muted-foreground/40 hover:text-muted-foreground'}`}
            title="Lista"
          >
            <LayoutList className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Filter Dropdowns */}
      {showFilters && (
        <div className="mb-3 flex items-center gap-3 flex-wrap shrink-0 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="relative">
            <select
              value={filterDimension}
              onChange={e => setFilterDimension(e.target.value)}
              className="text-xs px-3 py-1.5 pr-7 bg-card border border-white/[0.06] rounded-lg
                text-foreground appearance-none cursor-pointer focus:outline-none focus:border-assesi-blue/30"
            >
              <option value="">Todas as dimensoes</option>
              {dimensions.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
          </div>
          <div className="relative">
            <select
              value={filterClassification}
              onChange={e => setFilterClassification(e.target.value)}
              className="text-xs px-3 py-1.5 pr-7 bg-card border border-white/[0.06] rounded-lg
                text-foreground appearance-none cursor-pointer focus:outline-none focus:border-assesi-blue/30"
            >
              <option value="">Todas as classificacoes</option>
              <option value="essential">Essencial</option>
              <option value="mandatory">Obrigatorio</option>
              <option value="recommended">Recomendado</option>
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
          </div>
        </div>
      )}

      {/* Board + Side Panel layout */}
      <div className="flex-1 min-h-0 flex gap-0">
        {/* Board area */}
        <div className={`flex-1 min-w-0 transition-all duration-300 ${selectedCard ? 'pr-0' : ''}`}>
          {viewMode === 'board' ? (
            <Kanban
              value={columns}
              onValueChange={handleColumnsChange}
              getItemValue={(card) => card.id}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              className="h-full"
            >
              <KanbanBoard className={`grid gap-3 h-full ${
                selectedCard
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}>
                {COLUMN_ORDER.map(colKey => {
                  const col = COLUMN_CONFIG[colKey]
                  const colCards = columns[colKey].filter(filterCard)
                  const totalInColumn = columns[colKey].length
                  const stats = getColumnStats(colKey)
                  const isCollapsed = collapsedColumns.has(colKey)

                  if (isCollapsed) {
                    return (
                      <KanbanColumn
                        key={colKey}
                        value={colKey}
                        className={`rounded-xl border border-white/[0.05] border-t-2 ${col.borderColor} bg-card shadow-xs
                          flex flex-col items-center py-3 px-1 cursor-pointer hover:bg-white/[0.02] transition-colors h-full min-w-[44px] max-w-[44px]`}
                      >
                        <button
                          onClick={() => toggleColumnCollapse(colKey)}
                          className="flex flex-col items-center gap-2"
                        >
                          <span className={`size-2 rounded-full ${col.dotColor}`} />
                          <span className={`text-xs font-semibold ${col.headerText} [writing-mode:vertical-lr] rotate-180`}>
                            {col.label}
                          </span>
                          <Badge variant="secondary" size="xs" className="text-[10px] tabular-nums">
                            {totalInColumn}
                          </Badge>
                          <ChevronRight className={`size-3 text-muted-foreground/40 mt-1`} />
                        </button>
                        <KanbanColumnContent value={colKey} className="hidden">
                          {/* Hidden but needed for dnd-kit */}
                          {colCards.map(card => (
                            <KanbanItem key={card.id} value={card.id}>
                              <div />
                            </KanbanItem>
                          ))}
                        </KanbanColumnContent>
                      </KanbanColumn>
                    )
                  }

                  return (
                    <KanbanColumn
                      key={colKey}
                      value={colKey}
                      className={`rounded-xl border border-white/[0.05] border-t-2 ${col.borderColor} bg-card shadow-xs flex flex-col overflow-hidden h-full`}
                    >
                      {/* Column Header */}
                      <div className={`px-3 py-2 flex items-center justify-between shrink-0 ${col.headerBg}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            onClick={() => toggleColumnCollapse(colKey)}
                            className="p-0.5 rounded hover:bg-white/5 transition-colors"
                            title="Recolher coluna"
                          >
                            <ChevronDown className={`size-3 ${col.headerText} transition-transform`} />
                          </button>
                          <span className={`size-2 rounded-full ${col.dotColor}`} />
                          <span className={`text-xs font-semibold ${col.headerText}`}>
                            {col.label}
                          </span>
                          <Badge variant="secondary" size="xs" className="text-[10px] tabular-nums">
                            {hasActiveFilters ? `${colCards.length}/${totalInColumn}` : totalInColumn}
                          </Badge>
                          {/* Essential count indicator */}
                          {stats.essential > 0 && (
                            <span className="text-[9px] text-red-400/60 tabular-nums" title={`${stats.essential} essenciais`}>
                              {stats.essential}E
                            </span>
                          )}
                        </div>
                        <KanbanColumnHandle
                          className="p-1 rounded hover:bg-white/5 transition-colors opacity-0 group-hover/kanban-column:opacity-100"
                          cursor
                        >
                          <GripVertical className="size-3 text-muted-foreground/40" />
                        </KanbanColumnHandle>
                      </div>

                      {/* Column progress mini-bar */}
                      {totalInColumn > 0 && (
                        <div className="px-3 pt-1 pb-0 shrink-0">
                          <div className="h-[2px] bg-white/[0.03] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                colKey === 'verified' ? 'bg-assesi-blue/60' :
                                colKey === 'fixed' ? 'bg-assesi-green/60' :
                                colKey === 'in_progress' ? 'bg-yellow-500/60' :
                                'bg-red-500/40'
                              }`}
                              style={{ width: `${hasActiveFilters ? (colCards.length / totalInColumn) * 100 : 100}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Cards — scrollable area */}
                      <KanbanColumnContent value={colKey} className="p-2 gap-2 flex-1 overflow-y-auto min-h-0 scroll-smooth">
                        {colCards.length > 10 ? (
                          // Group by dimension when many cards
                          groupByDimension(colCards).map(group => (
                            <div key={group.dimension}>
                              <div className="sticky top-0 z-10 bg-card/95 backdrop-blur-sm px-1 py-1 mb-1">
                                <span className="text-[9px] uppercase tracking-widest text-muted-foreground/25 font-semibold">
                                  {group.dimension}
                                </span>
                              </div>
                              {group.cards.map(card => (
                                <KanbanItem key={card.id} value={card.id}>
                                  <KanbanItemHandle asChild cursor>
                                    <div className="mb-2">
                                      <CardContent
                                        card={card}
                                        onClick={() => setSelectedCard(card)}
                                        onQuickMove={handleMoveCard}
                                        onQuickAssign={handleQuickAssign}
                                      />
                                    </div>
                                  </KanbanItemHandle>
                                </KanbanItem>
                              ))}
                            </div>
                          ))
                        ) : (
                          colCards.map(card => (
                            <KanbanItem key={card.id} value={card.id}>
                              <KanbanItemHandle asChild cursor>
                                <div>
                                  <CardContent
                                    card={card}
                                    onClick={() => setSelectedCard(card)}
                                    onQuickMove={handleMoveCard}
                                    onQuickAssign={handleQuickAssign}
                                  />
                                </div>
                              </KanbanItemHandle>
                            </KanbanItem>
                          ))
                        )}

                        {colCards.length === 0 && (
                          <div className={`flex-1 flex items-center justify-center py-8 border-2 border-dashed ${col.dropZoneBorder} rounded-lg mx-1 my-1`}>
                            <div className="text-center">
                              <div className={`size-8 rounded-full ${col.headerBg} flex items-center justify-center mx-auto mb-2`}>
                                <span className={`text-sm ${col.headerText}`}>
                                  {colKey === 'pending' ? '!' : colKey === 'in_progress' ? '~' : colKey === 'fixed' ? '+' : '✓'}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground/25">
                                {hasActiveFilters ? 'Nenhum resultado' : col.emptyText}
                              </p>
                            </div>
                          </div>
                        )}
                      </KanbanColumnContent>
                    </KanbanColumn>
                  )
                })}
              </KanbanBoard>

              {/* Drag Overlay — show actual card content */}
              <KanbanOverlay>
                {draggedCard ? (
                  <div className="rounded-lg border border-white/[0.15] bg-card shadow-2xl shadow-black/50 ring-2 ring-assesi-blue/30">
                    <div className="p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-sm font-mono font-bold text-foreground/90">
                          {draggedCard.criteriaCode}
                        </span>
                        <Badge
                          variant={(CLASSIFICATION_BADGE[draggedCard.classification] ?? CLASSIFICATION_BADGE.recommended).variant}
                          appearance="outline"
                          size="xs"
                        >
                          {(CLASSIFICATION_BADGE[draggedCard.classification] ?? CLASSIFICATION_BADGE.recommended).label}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {draggedCard.criteriaDescription}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-white/10 bg-card/90 size-full shadow-2xl shadow-black/50 backdrop-blur-sm" />
                )}
              </KanbanOverlay>
            </Kanban>
          ) : (
            /* List View */
            <div className="h-full overflow-y-auto space-y-1 pr-2">
              {COLUMN_ORDER.map(colKey => {
                const col = COLUMN_CONFIG[colKey]
                const colCards = columns[colKey].filter(filterCard)
                if (colCards.length === 0 && hasActiveFilters) return null

                return (
                  <div key={colKey} className="mb-4">
                    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${col.headerBg} mb-2`}>
                      <span className={`size-2 rounded-full ${col.dotColor}`} />
                      <span className={`text-xs font-semibold ${col.headerText}`}>{col.label}</span>
                      <Badge variant="secondary" size="xs" className="text-[10px] tabular-nums">
                        {colCards.length}
                      </Badge>
                    </div>
                    {colCards.map(card => {
                      const classBadge = CLASSIFICATION_BADGE[card.classification] ?? CLASSIFICATION_BADGE.recommended
                      return (
                        <button
                          key={card.id}
                          onClick={() => setSelectedCard(card)}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border border-transparent
                            hover:bg-white/[0.02] hover:border-white/[0.05] transition-all text-left group/listitem
                            ${selectedCard?.id === card.id ? 'bg-white/[0.03] border-assesi-blue/20' : ''}`}
                        >
                          <span className={`size-2 rounded-full ${col.dotColor} shrink-0`} />
                          <span className="text-xs font-mono font-bold text-foreground/80 w-16 shrink-0">{card.criteriaCode}</span>
                          <span className="text-xs text-muted-foreground flex-1 line-clamp-1">{card.criteriaDescription}</span>
                          <span className="text-[10px] text-muted-foreground/30 shrink-0 w-20 text-right">{card.dimension}</span>
                          <Badge variant={classBadge.variant} appearance="outline" size="xs" className="shrink-0">{classBadge.label}</Badge>
                          {card.assigneeName && (
                            <Avatar className="size-4 shrink-0">
                              {card.assigneeAvatar && <AvatarImage src={card.assigneeAvatar} />}
                              <AvatarFallback className="text-[6px]">{card.assigneeName.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                          )}
                          {/* Quick move on list hover */}
                          {NEXT_STATUS[card.status] && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleMoveCard(card.id, NEXT_STATUS[card.status]!) }}
                              className="p-1 rounded opacity-0 group-hover/listitem:opacity-100 hover:bg-white/[0.06] transition-all shrink-0"
                              title={`Mover para ${COLUMN_CONFIG[NEXT_STATUS[card.status]!].label}`}
                            >
                              <ChevronsRight className="size-3 text-muted-foreground" />
                            </button>
                          )}
                        </button>
                      )
                    })}
                    {colCards.length === 0 && (
                      <p className="text-[11px] text-muted-foreground/20 text-center py-4">{col.emptyText}</p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Side Panel */}
        {selectedCard && (
          <div
            className="w-[420px] shrink-0 border-l border-white/[0.05] bg-card flex flex-col h-full
              animate-in slide-in-from-right-4 fade-in duration-200 ml-3 rounded-xl overflow-hidden shadow-xl shadow-black/20"
          >
            {/* Panel header */}
            <div className="sticky top-0 bg-card/95 backdrop-blur-sm border-b border-white/[0.05] px-4 py-3 flex items-center justify-between z-10">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`size-2 rounded-full ${COLUMN_CONFIG[selectedCard.status].dotColor}`} />
                <span className="text-sm font-mono font-bold text-foreground/90 shrink-0">
                  {selectedCard.criteriaCode}
                </span>
                <Badge
                  variant={(CLASSIFICATION_BADGE[selectedCard.classification] ?? CLASSIFICATION_BADGE.recommended).variant}
                  appearance="outline"
                  size="xs"
                  className="shrink-0"
                >
                  {(CLASSIFICATION_BADGE[selectedCard.classification] ?? CLASSIFICATION_BADGE.recommended).label}
                </Badge>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => setSelectedCard(null)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
                  title="Fechar (Esc)"
                >
                  <PanelRightOpen className="size-4" />
                </button>
                <button
                  onClick={() => setSelectedCard(null)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Panel body - scrollable */}
            <div className="overflow-y-auto flex-1 p-4 space-y-4">
              {/* Description */}
              <div>
                <p className="text-sm leading-relaxed">{selectedCard.criteriaDescription}</p>
                <p className="text-[10px] text-muted-foreground/30 mt-1 uppercase tracking-wider">{selectedCard.dimension}</p>
              </div>

              {/* Status + Move actions */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/40 mb-2">
                  Status
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COLUMN_ORDER.map((colKey, idx) => {
                    const conf = COLUMN_CONFIG[colKey]
                    const isActive = selectedCard.status === colKey
                    return (
                      <button
                        key={colKey}
                        onClick={() => !isActive && handleMoveCard(selectedCard.id, colKey)}
                        disabled={isPending || isActive}
                        className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md border transition-all
                          ${isActive
                            ? `${conf.headerBg} ${conf.headerText} border-current/20 font-semibold`
                            : 'border-white/[0.06] text-muted-foreground hover:text-foreground hover:border-white/[0.1] hover:bg-white/[0.02]'
                          }
                          disabled:opacity-40 disabled:cursor-default`}
                      >
                        {!isActive && <ArrowRight className="size-2.5" />}
                        <span className={`size-1.5 rounded-full ${conf.dotColor}`} />
                        {conf.label}
                        <span className="text-[9px] text-muted-foreground/30 ml-0.5">{idx + 1}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Assignee */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/40 mb-2">
                  Responsavel
                </p>
                <div className="relative">
                  <button
                    onClick={() => setShowAssignMenu(!showAssignMenu)}
                    className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-white/[0.06]
                      bg-background hover:bg-white/[0.02] hover:border-white/[0.1] transition-all w-full text-left"
                  >
                    {selectedCard.assigneeName ? (
                      <>
                        <Avatar className="size-5">
                          {selectedCard.assigneeAvatar && <AvatarImage src={selectedCard.assigneeAvatar} />}
                          <AvatarFallback className="text-[8px]">
                            {selectedCard.assigneeName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="flex-1">{selectedCard.assigneeName}</span>
                        <X
                          className="size-3 text-muted-foreground/40 hover:text-foreground"
                          onClick={(e) => { e.stopPropagation(); handleAssign(null) }}
                        />
                      </>
                    ) : (
                      <>
                        <User className="size-3.5 text-muted-foreground/40" />
                        <span className="flex-1 text-muted-foreground/50">Atribuir responsavel...</span>
                        <ChevronDown className="size-3 text-muted-foreground/40" />
                      </>
                    )}
                  </button>

                  {showAssignMenu && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-[#1A1A1A] border border-white/[0.08] rounded-lg
                      shadow-xl shadow-black/40 z-20 py-1 max-h-48 overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-150">
                      {members.map(member => (
                        <button
                          key={member.id}
                          onClick={() => handleAssign(member.id)}
                          className="flex items-center gap-2 w-full px-3 py-2 text-xs text-left
                            hover:bg-white/[0.04] transition-colors"
                        >
                          <Avatar className="size-5">
                            {member.avatar && <AvatarImage src={member.avatar} />}
                            <AvatarFallback className="text-[8px]">
                              {member.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="flex-1">{member.name}</span>
                          <span className="text-[10px] text-muted-foreground/30">
                            {member.role === 'analyst' ? 'Analista' : 'Gestor'}
                          </span>
                        </button>
                      ))}
                      {members.length === 0 && (
                        <p className="px-3 py-2 text-[11px] text-muted-foreground/40">Nenhum membro encontrado</p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Screenshot */}
              {selectedCard.screenshotUrl && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/40 mb-2">
                    Evidencia
                  </p>
                  <div className="rounded-lg overflow-hidden border border-white/[0.06]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={selectedCard.screenshotUrl} alt="Evidencia" className="w-full" />
                  </div>
                </div>
              )}

              {/* Video tutorial */}
              {selectedCard.videoUrl && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/40 mb-2">
                    Tutorial
                  </p>
                  <a
                    href={selectedCard.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs text-assesi-blue hover:text-assesi-blue/80 transition-colors"
                  >
                    <Video className="size-3.5" />
                    Assistir tutorial
                    <ArrowRight className="size-3 -rotate-45" />
                  </a>
                </div>
              )}

              {/* Tabs: Comments / Activity */}
              <div>
                <div className="flex items-center border-b border-white/[0.05] mb-3">
                  <button
                    onClick={() => setActiveModalTab('comments')}
                    className={`flex items-center gap-1.5 text-xs px-3 py-2 border-b-2 transition-colors -mb-px
                      ${activeModalTab === 'comments'
                        ? 'border-assesi-blue text-foreground'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    <MessageCircle className="size-3" />
                    Comentarios
                    {selectedCard.commentCount > 0 && (
                      <span className="text-[10px] text-muted-foreground tabular-nums">({selectedCard.commentCount})</span>
                    )}
                  </button>
                  <button
                    onClick={() => setActiveModalTab('activity')}
                    className={`flex items-center gap-1.5 text-xs px-3 py-2 border-b-2 transition-colors -mb-px
                      ${activeModalTab === 'activity'
                        ? 'border-assesi-blue text-foreground'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    <Activity className="size-3" />
                    Atividade
                  </button>
                </div>

                {activeModalTab === 'comments' ? (
                  <div>
                    {loadingComments ? (
                      <div className="flex items-center justify-center py-6">
                        <div className="size-4 border-2 border-white/10 border-t-assesi-blue rounded-full animate-spin" />
                      </div>
                    ) : comments.length > 0 ? (
                      <div className="space-y-3 mb-3 max-h-64 overflow-y-auto pr-1">
                        {comments.map(comment => (
                          <div key={comment.id} className="flex gap-2.5">
                            <Avatar className="size-5 shrink-0 mt-0.5">
                              {comment.authorAvatar && <AvatarImage src={comment.authorAvatar} />}
                              <AvatarFallback className="text-[7px]">
                                {comment.authorName.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-baseline gap-2">
                                <span className="text-[11px] font-medium">{comment.authorName}</span>
                                <span className="text-[9px] text-muted-foreground/30 tabular-nums">
                                  {timeAgo(comment.createdAt)}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5 break-words">
                                {comment.content}
                              </p>
                            </div>
                          </div>
                        ))}
                        <div ref={commentsEndRef} />
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground/30 text-center py-4">
                        Nenhum comentario ainda. Inicie a conversa!
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    {loadingComments ? (
                      <div className="flex items-center justify-center py-6">
                        <div className="size-4 border-2 border-white/10 border-t-assesi-blue rounded-full animate-spin" />
                      </div>
                    ) : activities.length > 0 ? (
                      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                        {activities.map(activity => (
                          <div key={activity.id} className="flex gap-2.5">
                            <Avatar className="size-4 shrink-0 mt-0.5">
                              {activity.actorAvatar && <AvatarImage src={activity.actorAvatar} />}
                              <AvatarFallback className="text-[6px]">
                                {activity.actorName.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] text-muted-foreground leading-relaxed">
                                <span className="text-foreground/80 font-medium">{activity.actorName}</span>
                                {' '}
                                {activityLabel(activity.action, activity.details)}
                              </p>
                              <span className="text-[9px] text-muted-foreground/25 tabular-nums">
                                {timeAgo(activity.createdAt)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground/30 text-center py-4">
                        Nenhuma atividade registrada
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Comment input — sticky bottom */}
            <div className="border-t border-white/[0.05] p-3 shrink-0 bg-card/95 backdrop-blur-sm">
              <div className="flex gap-2">
                <Avatar className="size-5 shrink-0 mt-1">
                  <AvatarFallback className="text-[7px]">
                    {(members.find(m => m.id === userId)?.name || 'U').charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 flex gap-1.5">
                  <input
                    type="text"
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                    placeholder="Escreva um comentario..."
                    className="flex-1 text-xs px-3 py-1.5 bg-background border border-white/[0.06] rounded-lg
                      focus:border-assesi-blue/50 focus:outline-none focus:ring-1 focus:ring-assesi-blue/20
                      placeholder:text-muted-foreground/25 text-foreground"
                  />
                  <button
                    onClick={handleAddComment}
                    disabled={isPending || !commentText.trim()}
                    className="p-1.5 bg-assesi-blue hover:bg-assesi-blue/90 text-white rounded-lg
                      disabled:opacity-30 disabled:cursor-not-allowed transition-colors shrink-0"
                  >
                    <Send className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
