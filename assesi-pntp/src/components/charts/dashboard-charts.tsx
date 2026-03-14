'use client'

import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, RadarChart, Radar, PolarGrid, PolarAngleAxis,
  LineChart, Line, CartesianGrid, Legend, Area, AreaChart
} from 'recharts'

// Brand colors — Assesi Brasil logo palette
const COLORS = {
  blue: '#1A73E8',
  green: '#34A853',
  yellow: '#FBBC04',
  orange: '#EA4335',
  red: '#EA4335',
  silver: '#C0C0C0',
  bronze: '#FBBC04',
}

const SEAL_COLORS: Record<string, string> = {
  diamante: COLORS.blue,
  ouro: COLORS.yellow,
  prata: COLORS.silver,
  elevado: '#8B5CF6',
  intermediario: COLORS.yellow,
  basico: COLORS.bronze,
  inicial: '#EF4444',
  bronze: COLORS.bronze,
  nenhum: '#555555',
  inexistente: '#555555',
}

const customTooltipStyle = {
  backgroundColor: '#2B2B2B',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '12px',
  padding: '10px 14px',
  color: '#F5F5F5',
  fontSize: '13px',
}

// ---------------------
// Situacao por Dimensao — Stacked Horizontal BarChart (Conforme vs Nao Conforme)
// ---------------------
export function DimensionFailuresChart({ data }: { data: { name: string; conforme: number; naoConforme: number }[] }) {
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Situacao por Dimensao
      </h3>
      <ResponsiveContainer width="100%" height={data.length * 36 + 20}>
        <BarChart data={data} layout="vertical" margin={{ left: 10, right: 30, top: 0, bottom: 0 }}>
          <XAxis type="number" tick={{ fill: '#A0A0A0', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" tick={{ fill: '#F5F5F5', fontSize: 11 }} width={140} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={customTooltipStyle}
            cursor={{ fill: 'rgba(255,255,255,0.03)' }}
          />
          <Bar dataKey="conforme" name="Conforme" stackId="status" fill={COLORS.green} radius={[0, 0, 0, 0]} barSize={14} />
          <Bar dataKey="naoConforme" name="Nao Conforme" stackId="status" fill={COLORS.red} radius={[0, 6, 6, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-6 mt-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.green }} />
          Conforme
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.red }} />
          Nao Conforme
        </span>
      </div>
    </div>
  )
}

// ---------------------
// Seal Distribution — PieChart with custom center label
// ---------------------
export function SealDistributionChart({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0)

  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Distribuição de Selos
      </h3>
      <div className="flex items-center gap-4">
        <ResponsiveContainer width={160} height={160}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              cx="50%"
              cy="50%"
              innerRadius={45}
              outerRadius={70}
              strokeWidth={2}
              stroke="#1A1A1A"
            >
              {data.map((entry, i) => (
                <Cell key={i} fill={SEAL_COLORS[entry.name.toLowerCase()] || COLORS.silver} />
              ))}
            </Pie>
            <Tooltip contentStyle={customTooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="space-y-2 flex-1">
          {data.map((item) => (
            <div key={item.name} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: SEAL_COLORS[item.name.toLowerCase()] || COLORS.silver }}
                />
                <span className="text-muted-foreground capitalize">{item.name}</span>
              </div>
              <span className="font-semibold">{item.value}</span>
            </div>
          ))}
          <div className="border-t border-border/30 pt-1.5 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Total</span>
            <span className="font-bold">{total}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------
// Score Timeline — AreaChart
// ---------------------
export function ScoreTimelineChart({ data }: { data: { date: string; score: number }[] }) {
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Evolução do Score
      </h3>
      <ResponsiveContainer width="100%" height={200}>
        <AreaChart data={data} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS.blue} stopOpacity={0.3} />
              <stop offset="95%" stopColor={COLORS.blue} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="date" tick={{ fill: '#A0A0A0', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} tick={{ fill: '#A0A0A0', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={customTooltipStyle} formatter={(v) => [`${Number(v).toFixed(1)}`, 'Score']} />
          <Area
            type="monotone"
            dataKey="score"
            stroke={COLORS.blue}
            strokeWidth={2.5}
            fill="url(#scoreGradient)"
            dot={{ fill: COLORS.blue, strokeWidth: 0, r: 4 }}
            activeDot={{ fill: COLORS.blue, strokeWidth: 2, stroke: '#fff', r: 6 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

// ---------------------
// Criteria Status — "pill" bar chart (inspired by Dashboard_inspo)
// ---------------------
export function CriteriaStatusChart({ data }: { data: { label: string; passed: number; failed: number }[] }) {
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Critérios por Classificação
      </h3>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 0, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: '#A0A0A0', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#A0A0A0', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={customTooltipStyle} />
          <Bar dataKey="passed" name="Aprovados" fill={COLORS.green} radius={[6, 6, 0, 0]} barSize={20} />
          <Bar dataKey="failed" name="Reprovados" fill={COLORS.red} radius={[6, 6, 0, 0]} barSize={20} />
        </BarChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-6 mt-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.green }} />
          Aprovados
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.red }} />
          Reprovados
        </span>
      </div>
    </div>
  )
}

// ---------------------
// Radar Chart — Dimension Coverage (for municipality detail)
// ---------------------
export function DimensionRadarChart({ data }: { data: { dimension: string; score: number }[] }) {
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Cobertura por Dimensão
      </h3>
      <ResponsiveContainer width="100%" height={280}>
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke="rgba(255,255,255,0.08)" />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fill: '#A0A0A0', fontSize: 10 }}
            tickLine={false}
          />
          <Radar
            dataKey="score"
            stroke={COLORS.blue}
            fill={COLORS.blue}
            fillOpacity={0.2}
            strokeWidth={2}
            dot={{ fill: COLORS.blue, r: 3 }}
          />
          <Tooltip contentStyle={customTooltipStyle} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ---------------------
// Recent Analyses List (styled matching inspo)
// ---------------------
export function RecentAnalysesList({ analyses }: { analyses: { id: string; municipality: string; score: number | null; seal: string | null; date: string; status: string }[] }) {
  const sealEmoji: Record<string, string> = {
    diamante: '💎',
    ouro: '🥇',
    prata: '🥈',
    elevado: '🏅',
    intermediario: '📊',
    basico: '📋',
    inicial: '🔰',
    bronze: '🥉',
  }

  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Análises Recentes
      </h3>
      <div className="space-y-3">
        {analyses.length === 0 ? (
          <p className="text-sm text-muted-foreground/60 py-4 text-center">Nenhuma análise realizada ainda</p>
        ) : (
          analyses.map((a) => (
            <div key={a.id} className="flex items-center justify-between py-2 px-3 rounded-xl hover:bg-accent/30 transition-colors">
              <div className="flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full ${
                  a.status === 'completed' ? 'bg-assesi-green' :
                  a.status === 'running' ? 'bg-assesi-yellow animate-pulse' :
                  a.status === 'failed' ? 'bg-destructive' : 'bg-muted-foreground/50'
                }`} />
                <div>
                  <p className="text-sm font-medium">{a.municipality}</p>
                  <p className="text-xs text-muted-foreground">{a.date}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {a.score != null && (
                  <span className={`text-sm font-bold ${
                    a.score >= 80 ? 'text-assesi-green' :
                    a.score >= 50 ? 'text-assesi-yellow' : 'text-assesi-red'
                  }`}>
                    {a.score.toFixed(1)}
                  </span>
                )}
                {a.seal && (
                  <span className="text-lg">{sealEmoji[a.seal] || ''}</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// ---------------------
// Stats card with mini spark
// ---------------------
export function StatsCard({ title, value, subtitle, icon, color, trend }: {
  title: string
  value: string
  subtitle: string
  icon: string
  color: 'blue' | 'green' | 'yellow' | 'orange'
  trend?: { value: string; up: boolean } | null
}) {
  const colorMap = {
    blue: { bg: 'bg-assesi-blue/10', text: 'text-assesi-blue', border: 'border-assesi-blue/20', glow: 'hover:shadow-assesi-blue/10' },
    green: { bg: 'bg-assesi-green/10', text: 'text-assesi-green', border: 'border-assesi-green/20', glow: 'hover:shadow-assesi-green/10' },
    yellow: { bg: 'bg-assesi-yellow/10', text: 'text-assesi-yellow', border: 'border-assesi-yellow/20', glow: 'hover:shadow-assesi-yellow/10' },
    orange: { bg: 'bg-assesi-orange/10', text: 'text-assesi-orange', border: 'border-assesi-orange/20', glow: 'hover:shadow-assesi-orange/10' },
  }
  const c = colorMap[color]

  return (
    <div className={`bg-card rounded-2xl border border-border/50 p-5 hover:border-${color === 'blue' ? 'assesi-blue' : color === 'green' ? 'assesi-green' : color === 'yellow' ? 'assesi-yellow' : 'assesi-orange'}/30 transition-all duration-300 hover:shadow-lg ${c.glow}`}>
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center`}>
          <span className="text-lg">{icon}</span>
        </div>
        {trend && (
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
            trend.up ? 'bg-assesi-green/10 text-assesi-green' : 'bg-assesi-red/10 text-assesi-red'
          }`}>
            {trend.up ? '↑' : '↓'} {trend.value}
          </span>
        )}
      </div>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-bold ${c.text}`}>{value}</span>
        <span className="text-sm text-muted-foreground">{subtitle}</span>
      </div>
    </div>
  )
}
