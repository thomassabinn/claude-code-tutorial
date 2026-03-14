'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import {
  Columns3, ArrowRight, Search, Building2, Landmark,
  ChevronDown, ArrowUpDown, TrendingUp, Shield,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge-2'

// --- Types ---

type Municipality = {
  id: string
  name: string
  stateCode: string
  entityType: 'executive' | 'legislative'
  currentScore: number | null
  currentSeal: string | null
}

type CardCounts = {
  pending: number
  in_progress: number
  fixed: number
  verified: number
  total: number
}

type Props = {
  isAdmin: boolean
  municipalities: Municipality[]
  cardCountsByMunicipality: Record<string, CardCounts>
  userName: string
}

type SortField = 'name' | 'progress' | 'pending' | 'total'
type SortDir = 'asc' | 'desc'

const SEAL_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  diamante: { label: 'Diamante', color: 'text-assesi-blue', bg: 'bg-assesi-blue/10' },
  ouro: { label: 'Ouro', color: 'text-assesi-yellow', bg: 'bg-assesi-yellow/10' },
  prata: { label: 'Prata', color: 'text-[#C0C0C0]', bg: 'bg-white/[0.05]' },
  elevado: { label: 'Elevado', color: 'text-purple-400', bg: 'bg-purple-400/10' },
  intermediario: { label: 'Intermediário', color: 'text-amber-400', bg: 'bg-amber-400/10' },
  basico: { label: 'Básico', color: 'text-orange-400', bg: 'bg-orange-400/10' },
  inicial: { label: 'Inicial', color: 'text-red-400', bg: 'bg-red-400/10' },
  bronze: { label: 'Bronze', color: 'text-assesi-yellow', bg: 'bg-assesi-yellow/10' },
  inexistente: { label: 'Inexistente', color: 'text-muted-foreground', bg: 'bg-muted/10' },
}

// --- Admin View: Grid of all municipalities ---

function AdminKanbanView({
  municipalities,
  cardCounts,
}: {
  municipalities: Municipality[]
  cardCounts: Record<string, CardCounts>
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [sortField, setSortField] = useState<SortField>('pending')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [filterEntity, setFilterEntity] = useState<string>('')
  const [showOnlyWithCards, setShowOnlyWithCards] = useState(true)

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('desc')
    }
  }

  const filtered = useMemo(() => {
    let result = municipalities

    if (showOnlyWithCards) {
      result = result.filter(m => cardCounts[m.id]?.total > 0)
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      result = result.filter(m =>
        m.name.toLowerCase().includes(q) || m.stateCode.toLowerCase().includes(q)
      )
    }

    if (filterEntity) {
      result = result.filter(m => m.entityType === filterEntity)
    }

    result.sort((a, b) => {
      const ca = cardCounts[a.id] || { pending: 0, in_progress: 0, fixed: 0, verified: 0, total: 0 }
      const cb = cardCounts[b.id] || { pending: 0, in_progress: 0, fixed: 0, verified: 0, total: 0 }
      const pctA = ca.total > 0 ? (ca.fixed + ca.verified) / ca.total : 0
      const pctB = cb.total > 0 ? (cb.fixed + cb.verified) / cb.total : 0

      let cmp = 0
      switch (sortField) {
        case 'name': cmp = a.name.localeCompare(b.name); break
        case 'progress': cmp = pctA - pctB; break
        case 'pending': cmp = ca.pending - cb.pending; break
        case 'total': cmp = ca.total - cb.total; break
      }
      return sortDir === 'desc' ? -cmp : cmp
    })

    return result
  }, [municipalities, cardCounts, searchQuery, filterEntity, showOnlyWithCards, sortField, sortDir])

  // Aggregate stats
  const totalStats = useMemo(() => {
    const stats = { pending: 0, in_progress: 0, fixed: 0, verified: 0, total: 0, municipalities: 0 }
    for (const m of municipalities) {
      const c = cardCounts[m.id]
      if (!c || c.total === 0) continue
      stats.municipalities++
      stats.pending += c.pending
      stats.in_progress += c.in_progress
      stats.fixed += c.fixed
      stats.verified += c.verified
      stats.total += c.total
    }
    return stats
  }, [municipalities, cardCounts])

  const overallProgress = totalStats.total > 0
    ? Math.round(((totalStats.fixed + totalStats.verified) / totalStats.total) * 100)
    : 0

  return (
    <div className="space-y-5">
      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <StatCard label="Municipios Ativos" value={totalStats.municipalities} icon={Building2} />
        <StatCard label="Total de Cards" value={totalStats.total} icon={Columns3} />
        <StatCard label="Pendentes" value={totalStats.pending} icon={Shield} color="text-red-400" />
        <StatCard label="Em Correcao" value={totalStats.in_progress} color="text-yellow-400" />
        <StatCard label="Concluidos" value={totalStats.fixed + totalStats.verified} color="text-green-400" />
        <div className="rounded-xl bg-card border border-white/[0.05] p-3 flex flex-col justify-between">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground/40">Progresso Geral</span>
          <div className="flex items-end gap-2 mt-1">
            <span className="text-xl font-bold tabular-nums font-display">{overallProgress}%</span>
            <div className="flex-1 mb-1.5">
              <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-assesi-blue to-assesi-green rounded-full transition-all duration-500"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground/50" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Buscar municipio..."
            className="w-full text-sm pl-8 pr-3 py-1.5 bg-card border border-white/[0.06] rounded-lg
              focus:border-assesi-blue/50 focus:outline-none focus:ring-1 focus:ring-assesi-blue/20
              placeholder:text-muted-foreground/30 text-foreground"
          />
        </div>

        <div className="relative">
          <select
            value={filterEntity}
            onChange={e => setFilterEntity(e.target.value)}
            className="text-xs px-3 py-1.5 pr-7 bg-card border border-white/[0.06] rounded-lg
              text-foreground appearance-none cursor-pointer focus:outline-none focus:border-assesi-blue/30"
          >
            <option value="">Todos os tipos</option>
            <option value="executive">Prefeitura</option>
            <option value="legislative">Camara</option>
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
        </div>

        <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showOnlyWithCards}
            onChange={e => setShowOnlyWithCards(e.target.checked)}
            className="rounded border-white/20 bg-white/[0.05] text-assesi-blue focus:ring-assesi-blue/30"
          />
          Apenas com cards
        </label>

        <div className="flex-1" />

        <span className="text-[11px] text-muted-foreground/30 tabular-nums">
          {filtered.length} municipio{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Sort buttons */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground/30">Ordenar:</span>
        {[
          { field: 'pending' as SortField, label: 'Pendentes' },
          { field: 'progress' as SortField, label: 'Progresso' },
          { field: 'total' as SortField, label: 'Total' },
          { field: 'name' as SortField, label: 'Nome' },
        ].map(({ field, label }) => (
          <button
            key={field}
            onClick={() => toggleSort(field)}
            className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md border transition-colors
              ${sortField === field
                ? 'border-assesi-blue/30 bg-assesi-blue/10 text-assesi-blue'
                : 'border-white/[0.04] text-muted-foreground/50 hover:text-muted-foreground hover:border-white/[0.08]'
              }`}
          >
            {label}
            {sortField === field && (
              <ArrowUpDown className={`size-2.5 ${sortDir === 'desc' ? 'rotate-180' : ''} transition-transform`} />
            )}
          </button>
        ))}
      </div>

      {/* Municipality cards grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Nenhum municipio encontrado"
          description={showOnlyWithCards
            ? 'Nenhum municipio possui cards de correcao ainda. Execute uma analise para gerar cards automaticamente.'
            : 'Nenhum municipio corresponde aos filtros selecionados.'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map(muni => (
            <MunicipalityCard
              key={muni.id}
              municipality={muni}
              counts={cardCounts[muni.id]}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// --- Manager View: Single municipality focus ---

function ManagerKanbanView({
  municipalities,
  cardCounts,
  userName,
}: {
  municipalities: Municipality[]
  cardCounts: Record<string, CardCounts>
  userName: string
}) {
  // Managers usually have 1 municipality, but could have multiple
  const munisWithCards = municipalities.filter(m => cardCounts[m.id]?.total > 0)
  const munisWithoutCards = municipalities.filter(m => !cardCounts[m.id] || cardCounts[m.id].total === 0)

  if (municipalities.length === 0) {
    return (
      <EmptyState
        title="Nenhum municipio vinculado"
        description="Voce ainda nao esta vinculado a nenhum municipio. Solicite ao administrador para adiciona-lo como membro."
      />
    )
  }

  // If manager has exactly 1 municipality with cards, redirect-like prominent card
  if (municipalities.length === 1 && munisWithCards.length === 1) {
    const muni = munisWithCards[0]
    const counts = cardCounts[muni.id]
    const progress = counts.total > 0 ? Math.round(((counts.fixed + counts.verified) / counts.total) * 100) : 0

    return (
      <div className="space-y-6">
        {/* Welcome */}
        <div>
          <p className="text-sm text-muted-foreground/50">
            Bem-vindo, <span className="text-foreground/70">{userName}</span>
          </p>
        </div>

        {/* Main card — large, prominent */}
        <Link
          href={`/dashboard/municipalities/${muni.id}/board`}
          className="block rounded-2xl bg-card border border-white/[0.06] p-6 hover:bg-white/[0.02] hover:border-white/[0.1]
            transition-all group"
        >
          <div className="flex items-start justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className={`size-11 rounded-xl flex items-center justify-center ${
                muni.entityType === 'legislative' ? 'bg-assesi-blue/10' : 'bg-assesi-green/10'
              }`}>
                {muni.entityType === 'legislative'
                  ? <Landmark className="size-5 text-assesi-blue" />
                  : <Building2 className="size-5 text-assesi-green" />}
              </div>
              <div>
                <h3 className="text-base font-semibold group-hover:text-white transition-colors">{muni.name}</h3>
                <p className="text-xs text-muted-foreground/40 mt-0.5">
                  {muni.stateCode} · {muni.entityType === 'executive' ? 'Prefeitura' : 'Camara'}
                  {muni.currentSeal && (
                    <span className={`ml-2 ${SEAL_CONFIG[muni.currentSeal]?.color || 'text-muted-foreground/30'}`}>
                      {SEAL_CONFIG[muni.currentSeal]?.label || muni.currentSeal}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <ArrowRight className="size-5 text-muted-foreground/20 group-hover:text-foreground/50 group-hover:translate-x-1 transition-all" />
          </div>

          {/* Progress */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-muted-foreground/50">Progresso de correcoes</span>
              <span className="text-sm font-bold tabular-nums">{progress}%</span>
            </div>
            <div className="h-2 bg-white/[0.04] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-assesi-blue to-assesi-green rounded-full transition-all duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Status breakdown */}
          <div className="grid grid-cols-4 gap-3">
            <StatusPill label="Pendentes" count={counts.pending} dotColor="bg-red-500" />
            <StatusPill label="Em correcao" count={counts.in_progress} dotColor="bg-yellow-500" />
            <StatusPill label="Corrigidos" count={counts.fixed} dotColor="bg-green-500" />
            <StatusPill label="Verificados" count={counts.verified} dotColor="bg-blue-500" />
          </div>
        </Link>

        {/* Quick action */}
        <div className="flex justify-center">
          <Link
            href={`/dashboard/municipalities/${muni.id}/board`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-assesi-blue hover:bg-assesi-blue/90
              text-white text-sm font-medium transition-colors"
          >
            <Columns3 className="size-4" />
            Abrir Quadro de Correcoes
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    )
  }

  // Multiple municipalities or mixed state
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground/50">
          Bem-vindo, <span className="text-foreground/70">{userName}</span>
        </p>
      </div>

      {munisWithCards.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs uppercase tracking-wider text-muted-foreground/30 font-semibold">
            Seus municipios com correcoes
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {munisWithCards.map(muni => (
              <MunicipalityCard
                key={muni.id}
                municipality={muni}
                counts={cardCounts[muni.id]}
              />
            ))}
          </div>
        </div>
      )}

      {munisWithoutCards.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs uppercase tracking-wider text-muted-foreground/30 font-semibold">
            Sem correcoes pendentes
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {munisWithoutCards.map(muni => (
              <div
                key={muni.id}
                className="rounded-xl bg-card border border-white/[0.04] p-4 flex items-center gap-3 opacity-60"
              >
                <div className={`size-9 rounded-lg flex items-center justify-center ${
                  muni.entityType === 'legislative' ? 'bg-assesi-blue/10' : 'bg-assesi-green/10'
                }`}>
                  {muni.entityType === 'legislative'
                    ? <Landmark className="size-4 text-assesi-blue/60" />
                    : <Building2 className="size-4 text-assesi-green/60" />}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground/60">{muni.name}</p>
                  <p className="text-[11px] text-muted-foreground/30">
                    {muni.stateCode} · Nenhuma analise executada
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// --- Shared Components ---

function MunicipalityCard({
  municipality: muni,
  counts,
}: {
  municipality: Municipality
  counts: CardCounts | undefined
}) {
  const c = counts || { pending: 0, in_progress: 0, fixed: 0, verified: 0, total: 0 }
  const progress = c.total > 0 ? Math.round(((c.fixed + c.verified) / c.total) * 100) : 0
  const hasCards = c.total > 0

  return (
    <Link
      href={`/dashboard/municipalities/${muni.id}/board`}
      className={`rounded-xl bg-card border border-white/[0.05] p-4 flex flex-col gap-3
        hover:bg-white/[0.02] hover:border-white/[0.1] transition-all group ${!hasCards ? 'opacity-50' : ''}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${
            muni.entityType === 'legislative' ? 'bg-assesi-blue/10' : 'bg-assesi-green/10'
          }`}>
            {muni.entityType === 'legislative'
              ? <Landmark className="size-3.5 text-assesi-blue" />
              : <Building2 className="size-3.5 text-assesi-green" />}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate group-hover:text-white transition-colors">{muni.name}</p>
            <p className="text-[10px] text-muted-foreground/30 flex items-center gap-1.5">
              {muni.stateCode}
              {muni.currentScore != null && (
                <>
                  <span className="text-muted-foreground/15">·</span>
                  <span className="tabular-nums">{Math.round(muni.currentScore)}%</span>
                </>
              )}
              {muni.currentSeal && SEAL_CONFIG[muni.currentSeal] && (
                <>
                  <span className="text-muted-foreground/15">·</span>
                  <span className={SEAL_CONFIG[muni.currentSeal].color}>
                    {SEAL_CONFIG[muni.currentSeal].label}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
        <ArrowRight className="size-4 text-muted-foreground/15 group-hover:text-muted-foreground/40 group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>

      {hasCards ? (
        <>
          {/* Status dots row */}
          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1 text-muted-foreground/50">
              <span className="size-1.5 rounded-full bg-red-500" />
              <span className="tabular-nums font-medium text-foreground/60">{c.pending}</span>
            </span>
            <span className="flex items-center gap-1 text-muted-foreground/50">
              <span className="size-1.5 rounded-full bg-yellow-500" />
              <span className="tabular-nums font-medium text-foreground/60">{c.in_progress}</span>
            </span>
            <span className="flex items-center gap-1 text-muted-foreground/50">
              <span className="size-1.5 rounded-full bg-green-500" />
              <span className="tabular-nums font-medium text-foreground/60">{c.fixed}</span>
            </span>
            <span className="flex items-center gap-1 text-muted-foreground/50">
              <span className="size-1.5 rounded-full bg-blue-500" />
              <span className="tabular-nums font-medium text-foreground/60">{c.verified}</span>
            </span>
            <div className="flex-1" />
            <span className="text-muted-foreground/30 tabular-nums">{c.total} total</span>
          </div>

          {/* Progress bar */}
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1 bg-white/[0.04] rounded-full overflow-hidden">
              {/* Stacked segments */}
              <div className="h-full flex">
                {c.verified > 0 && (
                  <div
                    className="h-full bg-blue-500/70"
                    style={{ width: `${(c.verified / c.total) * 100}%` }}
                  />
                )}
                {c.fixed > 0 && (
                  <div
                    className="h-full bg-green-500/60"
                    style={{ width: `${(c.fixed / c.total) * 100}%` }}
                  />
                )}
                {c.in_progress > 0 && (
                  <div
                    className="h-full bg-yellow-500/40"
                    style={{ width: `${(c.in_progress / c.total) * 100}%` }}
                  />
                )}
              </div>
            </div>
            <span className="text-[11px] text-muted-foreground/40 tabular-nums w-8 text-right font-medium">{progress}%</span>
          </div>
        </>
      ) : (
        <p className="text-[11px] text-muted-foreground/25">Nenhuma correcao pendente</p>
      )}
    </Link>
  )
}

function StatusPill({ label, count, dotColor }: { label: string; count: number; dotColor: string }) {
  return (
    <div className="rounded-lg bg-white/[0.03] border border-white/[0.04] p-2.5 text-center">
      <div className="flex items-center justify-center gap-1.5 mb-1">
        <span className={`size-1.5 rounded-full ${dotColor}`} />
        <span className="text-lg font-bold tabular-nums">{count}</span>
      </div>
      <span className="text-[10px] text-muted-foreground/40">{label}</span>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string
  value: number
  icon?: React.ComponentType<{ className?: string }>
  color?: string
}) {
  return (
    <div className="rounded-xl bg-card border border-white/[0.05] p-3 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground/40">{label}</span>
        {Icon && <Icon className="size-3.5 text-muted-foreground/20" />}
      </div>
      <span className={`text-xl font-bold tabular-nums mt-1 font-display ${color || ''}`}>{value}</span>
    </div>
  )
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl bg-card border border-white/[0.05] p-16 flex flex-col items-center justify-center text-center">
      <div className="size-14 rounded-2xl bg-white/[0.04] flex items-center justify-center mb-5">
        <Columns3 className="size-6 text-muted-foreground/30" />
      </div>
      <h2 className="text-base font-semibold text-foreground/70 mb-2">{title}</h2>
      <p className="text-sm text-muted-foreground/40 max-w-sm">{description}</p>
      <Link
        href="/dashboard/municipalities"
        className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06]
          text-muted-foreground hover:text-foreground hover:bg-white/[0.10] transition-all text-sm"
      >
        Ver Municipios
        <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

// --- Main Export ---

export function KanbanGlobalClient({ isAdmin, municipalities, cardCountsByMunicipality, userName }: Props) {
  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold font-display">
            {isAdmin ? 'Kanban Global' : 'Quadro de Correcoes'}
          </h1>
          <p className="text-xs text-muted-foreground/40 mt-0.5">
            {isAdmin
              ? 'Acompanhe o progresso de correcoes de todos os municipios'
              : 'Acompanhe as correcoes do seu municipio'}
          </p>
        </div>
        <Badge
          variant={isAdmin ? 'primary' : 'success'}
          appearance="outline"
          size="sm"
        >
          {isAdmin ? 'Admin' : 'Gestor'}
        </Badge>
      </div>

      {/* Role-specific view */}
      {isAdmin ? (
        <AdminKanbanView
          municipalities={municipalities}
          cardCounts={cardCountsByMunicipality}
        />
      ) : (
        <ManagerKanbanView
          municipalities={municipalities}
          cardCounts={cardCountsByMunicipality}
          userName={userName}
        />
      )}
    </div>
  )
}
