'use client'

import {
  StatsCard,
  SealDistributionChart,
  RecentAnalysesList,
  CriteriaStatusChart,
} from '@/components/charts/dashboard-charts'

type Props = {
  municipalityCount: number
  analysisCount: number
  avgScore: number | null
  criteriaCount: number
  totalUrlMappings: number
  sealData: { name: string; value: number }[]
  analyses: { id: string; municipality: string; score: number | null; seal: string | null; date: string; status: string }[]
  cardCounts: { pending: number; in_progress: number; fixed: number; verified: number }
  isAdmin: boolean
}

export function DashboardClient({
  municipalityCount,
  analysisCount,
  avgScore,
  criteriaCount,
  totalUrlMappings,
  sealData,
  analyses,
  cardCounts,
  isAdmin,
}: Props) {
  // Criteria classification mock data (will be populated with real data once analyses exist)
  const criteriaByClassification = [
    { label: 'Essencial', passed: 0, failed: 0 },
    { label: 'Obrigatório', passed: 0, failed: 0 },
    { label: 'Recomendado', passed: 0, failed: 0 },
  ]

  const totalCards = cardCounts.pending + cardCounts.in_progress + cardCounts.fixed + cardCounts.verified

  return (
    <div>
      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatsCard
          title="Municípios"
          value={String(municipalityCount)}
          subtitle="cadastrados"
          icon="🏛️"
          color="blue"
        />
        <StatsCard
          title="Análises"
          value={String(analysisCount)}
          subtitle="realizadas"
          icon="📊"
          color="green"
        />
        <StatsCard
          title="Score Médio"
          value={avgScore != null ? avgScore.toFixed(1) : '—'}
          subtitle={avgScore != null ? 'pontos' : 'sem dados'}
          icon="⭐"
          color="yellow"
          trend={null}
        />
        <StatsCard
          title="URLs Mapeadas"
          value={String(totalUrlMappings)}
          subtitle={`de ~${municipalityCount * criteriaCount}`}
          icon="🔗"
          color="orange"
        />
      </div>

      {/* Kanban progress (only show if there are cards) */}
      {totalCards > 0 && (
        <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Kanban — Correção de Critérios
          </h3>
          <div className="grid grid-cols-4 gap-3">
            <KanbanColumn label="Pendente" count={cardCounts.pending} color="bg-red-500/20 text-red-400" icon="❌" />
            <KanbanColumn label="Em Correção" count={cardCounts.in_progress} color="bg-yellow-500/20 text-yellow-400" icon="🔧" />
            <KanbanColumn label="Corrigido" count={cardCounts.fixed} color="bg-green-500/20 text-green-400" icon="✅" />
            <KanbanColumn label="Verificado" count={cardCounts.verified} color="bg-blue-500/20 text-blue-400" icon="✔️" />
          </div>
        </div>
      )}

      {/* Charts Grid */}
      {municipalityCount > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          {/* Seal Distribution */}
          {sealData.length > 0 && (
            <SealDistributionChart data={sealData} />
          )}

          {/* Criteria Status */}
          <CriteriaStatusChart data={criteriaByClassification} />

          {/* Recent Analyses - spans full width */}
          <div className="lg:col-span-2">
            <RecentAnalysesList analyses={analyses} />
          </div>
        </div>
      )}
    </div>
  )
}

function KanbanColumn({ label, count, color, icon }: { label: string; count: number; color: string; icon: string }) {
  return (
    <div className={`rounded-xl px-4 py-3 text-center ${color}`}>
      <span className="text-lg">{icon}</span>
      <p className="text-2xl font-bold mt-1">{count}</p>
      <p className="text-xs opacity-80">{label}</p>
    </div>
  )
}
