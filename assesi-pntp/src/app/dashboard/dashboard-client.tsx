'use client'

import {
  MoreHorizontal,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  Trophy,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo } from 'react'
import { SEAL_COLORS, SEAL_LABELS } from '@/lib/seals'

// Brand colors — Assesi Brasil logo palette
const C = {
  green: '#34A853',
  yellow: '#FBBC04',
  blue: '#1A73E8',
  orange: '#EA4335',
  white: '#FFFFFF',
  muted: '#8E8E8E',
  card: '#1A1A1A',
  border: 'rgba(255,255,255,0.05)',
  bg: '#0D0D0D',
}


type TopMuni = { id: string; name: string; score: number; seal: string | null; state: string; entityType: string }
type ScorePoint = { municipality: string; municipalityId: string; score: number; date: string }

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
  topMunicipalities: TopMuni[]
  scoreHistory: ScorePoint[]
}

// Deterministic seeded PRNG to avoid hydration mismatch (server vs client)
function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807 + 0) % 2147483647
    return (s - 1) / 2147483646
  }
}

// Generate dual sparkline data (two lines: green + orange)
function generateDualSparkline(val1: number, val2: number, points: number = 10) {
  const rng = seededRandom(Math.round(val1 * 1000 + val2 * 7))
  const data: { a: number; b: number }[] = []
  let v1 = val1 * 0.5
  let v2 = val2 * 0.3
  for (let i = 0; i < points; i++) {
    v1 += (rng() - 0.35) * val1 * 0.2
    v2 += (rng() - 0.3) * val2 * 0.15
    data.push({ a: Math.max(0.5, v1), b: Math.max(0.3, v2) })
  }
  data.push({ a: val1 || 1, b: val2 || 1 })
  return data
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
  topMunicipalities,
  scoreHistory,
}: Props) {
  const totalCards = cardCounts.pending + cardCounts.in_progress + cardCounts.fixed + cardCounts.verified
  const completedAnalyses = analyses.filter(a => a.status === 'completed').length

  // Kanban data for horizontal bars
  const kanbanData = [
    { name: 'Pendente', value: cardCounts.pending, color: C.yellow },
    { name: 'Em Correção', value: cardCounts.in_progress, color: C.green },
    { name: 'Corrigido', value: cardCounts.fixed, color: C.green },
    { name: 'Verificado', value: cardCounts.verified, color: C.blue },
  ]

  // Memoize sparkline data to prevent re-renders
  const muniSparkData = useMemo(() => generateDualSparkline(municipalityCount + 1, totalUrlMappings / 10 + 1), [municipalityCount, totalUrlMappings])
  const analysisSparkData = useMemo(() => generateDualSparkline(completedAnalyses + 1, analysisCount + 1), [completedAnalyses, analysisCount])

  return (
    <div role="main" aria-label="Painel geral do dashboard">
      {/* Page Title + Filters */}
      <div className="flex items-center justify-between mb-7">
        <h1 className="text-[28px] font-extrabold text-white tracking-tight">PAINEL GERAL</h1>
        <div className="flex items-center gap-2.5">
          <FilterPill label="Período" value="Atual" />
          <FilterPill label="Município" value="Todos" />
          <FilterPill label="Perfil" value={isAdmin ? 'Admin' : 'Gestor'} />
          <div className="w-9 h-9 rounded-full flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assesi_solo.ico" alt="Assesi" className="w-7 h-7 object-contain" />
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-12 gap-[18px]">
        {/* Row 1: MUNICÍPIOS (3) + ANÁLISES (3) + TOP MUNICÍPIOS (6, row-span-2) */}

        {/* MUNICÍPIOS card */}
        <div className="col-span-12 md:col-span-6 lg:col-span-3">
          <MetricCard
            title="MUNICÍPIOS"
            metrics={[
              { value: String(municipalityCount), label: 'Cadastrados', trend: 'up', color: C.blue },
              { value: String(totalUrlMappings), label: 'URLs', trend: 'down', color: C.green },
            ]}
            sparkData={muniSparkData}
          />
        </div>

        {/* ANÁLISES card */}
        <div className="col-span-12 md:col-span-6 lg:col-span-3">
          <MetricCard
            title="ANÁLISES"
            metrics={[
              { value: String(completedAnalyses), label: 'Concluídas', trend: 'up', color: C.green },
              { value: String(analysisCount), label: 'Total', trend: 'up', color: C.blue },
            ]}
            sparkData={analysisSparkData}
            variant="dots"
          />
        </div>

        {/* TOP MUNICÍPIOS - tall card spanning 2 rows */}
        <div className="col-span-12 lg:col-span-6 lg:row-span-2">
          <TopMunicipalitiesCard municipalities={topMunicipalities} />
        </div>

        {/* Row 2: PROGRESSO (6) */}
        <div className="col-span-12 lg:col-span-6">
          <ProgressChart data={scoreHistory} />
        </div>

        {/* Row 3: VISÃO GERAL (6) + ATIVIDADE RECENTE (6) */}
        <div className="col-span-12 lg:col-span-6">
          <ScoreOverviewCard
            avgScore={avgScore}
            sealData={sealData}
            criteriaCount={criteriaCount}
          />
        </div>

        <div className="col-span-12 lg:col-span-6">
          <ActivityTimeline analyses={analyses} kanbanData={kanbanData} totalCards={totalCards} />
        </div>
      </div>
    </div>
  )
}

// ---- Sub Components ----

function FilterPill({ label, value }: { label: string; value: string }) {
  return (
    <button className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1A1A1A] border border-white/[0.06] text-[13px] text-white/70 hover:bg-[#222222] transition-all duration-200 cursor-pointer">
      <span className="text-white/40">{label}:</span>
      <span className="font-bold text-white">{value}</span>
      <svg className="w-3 h-3 text-white/30 ml-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
      </svg>
    </button>
  )
}

function CardHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-white/70">{title}</h3>
      <button
        className="w-6 h-6 rounded-md flex items-center justify-center text-white/25 hover:text-white/50 hover:bg-white/[0.06] transition-all cursor-pointer"
        aria-label={`Opcoes de ${title}`}
      >
        <MoreHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}

function MetricCard({
  title,
  metrics,
  sparkData,
  variant = 'line',
}: {
  title: string
  metrics: { value: string; label: string; trend: 'up' | 'down'; color: string }[]
  sparkData: { a: number; b: number }[]
  variant?: 'line' | 'dots'
}) {
  return (
    <div className="bg-[#1A1A1A] rounded-3xl p-5 h-full transition-all duration-300 overflow-hidden min-h-[200px] border border-white/[0.03]">
      <CardHeader title={title} />

      {/* Dual metrics */}
      <div className="flex items-start gap-5 mb-4">
        {metrics.map((m, i) => (
          <div key={i}>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[24px] font-extrabold text-white leading-none">{m.value}</span>
              {m.trend === 'up' ? (
                <TrendingUp className="w-3 h-3" style={{ color: m.color }} strokeWidth={2.5} />
              ) : (
                <TrendingDown className="w-3 h-3" style={{ color: m.color }} strokeWidth={2.5} />
              )}
            </div>
            <p className="text-[10px] text-white/30 font-medium tracking-wide">{m.label}</p>
          </div>
        ))}
      </div>

      {/* Sparkline chart */}
      <div className="h-[60px] -mx-2 -mb-2 mt-2">
        {variant === 'line' ? (
          <SparklineSVG data={sparkData} />
        ) : (
          <DotMatrix data={sparkData} />
        )}
      </div>
    </div>
  )
}

// SVG sparkline with two smooth lines (Catmull-Rom spline)
function SparklineSVG({ data }: { data: { a: number; b: number }[] }) {
  const w = 300
  const h = 55
  const pad = 4
  const maxVal = Math.max(...data.flatMap(d => [d.a, d.b]), 1)

  function getPoints(key: 'a' | 'b') {
    return data.map((d, i) => ({
      x: pad + (i / (data.length - 1)) * (w - pad * 2),
      y: h - pad - ((d[key] / maxVal) * (h - pad * 2)),
    }))
  }

  function toSmoothPath(key: 'a' | 'b') {
    const pts = getPoints(key)
    if (pts.length < 2) return ''
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[Math.min(pts.length - 1, i + 2)]
      const cp1x = p1.x + (p2.x - p0.x) / 6
      const cp1y = p1.y + (p2.y - p0.y) / 6
      const cp2x = p2.x - (p3.x - p1.x) / 6
      const cp2y = p2.y - (p3.y - p1.y) / 6
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    }
    return d
  }

  function toFillPath(key: 'a' | 'b') {
    const pts = getPoints(key)
    return `${toSmoothPath(key)} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`
  }

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="none" role="img" aria-label="Grafico de tendencia">
      <title>Grafico de tendencia</title>
      <defs>
        <linearGradient id="sfA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.blue} stopOpacity="0.15" />
          <stop offset="100%" stopColor={C.blue} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sfB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.green} stopOpacity="0.1" />
          <stop offset="100%" stopColor={C.green} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={toFillPath('a')} fill="url(#sfA)" />
      <path d={toSmoothPath('a')} fill="none" stroke={C.blue} strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
      <path d={toFillPath('b')} fill="url(#sfB)" />
      <path d={toSmoothPath('b')} fill="none" stroke={C.green} strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
    </svg>
  )
}

// Dot matrix visualization
function DotMatrix({ data }: { data: { a: number; b: number }[] }) {
  const rows = 5
  const maxA = Math.max(...data.map(d => d.a))
  const maxB = Math.max(...data.map(d => d.b))

  return (
    <div className="flex items-end justify-center gap-[7px] h-full pb-2 px-3">
      {data.map((d, col) => {
        const aLevel = Math.ceil((d.a / maxA) * rows)
        const bLevel = Math.ceil((d.b / maxB) * rows)
        return (
          <div key={col} className="flex flex-col gap-[5px]">
            {Array.from({ length: rows }).map((_, row) => {
              const rowIdx = rows - row
              const isA = rowIdx <= aLevel
              const isB = rowIdx <= bLevel
              const color = isA && isB ? C.blue : isA ? C.blue : isB ? C.green : 'rgba(255,255,255,0.06)'
              return (
                <div
                  key={row}
                  className="w-[9px] h-[9px] rounded-full"
                  style={{ backgroundColor: color, opacity: isA || isB ? 0.9 : 1 }}
                />
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

// ---- NEW: Top Municipalities Ranking ----

function TopMunicipalitiesCard({ municipalities }: { municipalities: TopMuni[] }) {
  const maxScore = 100

  return (
    <div className="bg-[#1A1A1A] rounded-3xl p-5 h-full flex flex-col transition-all duration-300 min-h-[340px] border border-white/[0.03]">
      <CardHeader title="TOP MUNICÍPIOS" />

      {municipalities.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-8">
          <Trophy className="w-8 h-8 text-white/10" strokeWidth={1.5} />
          <p className="text-[11px] text-white/20">Nenhum município avaliado</p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between">
          <div className="flex flex-col flex-1 justify-evenly">
            {municipalities.map((m, i) => {
              const sealKey = m.seal || 'nenhum'
              const barColor = SEAL_COLORS[sealKey] || SEAL_COLORS.nenhum
              const sealLabel = SEAL_LABELS[sealKey] || 'Sem Selo'
              const barWidth = Math.max((m.score / maxScore) * 100, 8)
              const entityLabel = m.entityType === 'executive' ? 'Exec' : 'Leg'

              return (
                <Link
                  key={m.id}
                  href={`/dashboard/municipalities/${m.id}`}
                  className="group flex items-center gap-3 cursor-pointer"
                >
                  {/* Rank number */}
                  <span className="text-[12px] font-bold text-white/25 w-4 text-right shrink-0">
                    {i + 1}
                  </span>

                  {/* Municipality name + entity badge */}
                  <div className="w-[140px] shrink-0 flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] text-white/60 font-medium truncate group-hover:text-white/80 transition-colors">
                      {m.name}
                    </span>
                    <span
                      className="text-[7px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0"
                      style={{
                        backgroundColor: m.entityType === 'executive' ? `${C.blue}20` : `${C.orange}20`,
                        color: m.entityType === 'executive' ? `${C.blue}BB` : `${C.orange}BB`,
                      }}
                    >
                      {entityLabel}
                    </span>
                  </div>

                  {/* Score bar */}
                  <div className="flex-1 h-[32px] bg-white/[0.03] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full flex items-center justify-end pr-3 transition-all duration-700 group-hover:brightness-110"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: barColor,
                        opacity: 0.9,
                      }}
                    >
                      <span className="text-[11px] font-extrabold text-white drop-shadow-sm">
                        {m.score.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  {/* Seal badge */}
                  <span
                    className="text-[8px] font-bold uppercase tracking-wider px-2 py-1 rounded shrink-0 min-w-[56px] text-center"
                    style={{
                      backgroundColor: `${barColor}15`,
                      color: `${barColor}CC`,
                    }}
                  >
                    {sealLabel}
                  </span>
                </Link>
              )
            })}
          </div>

          {/* X-axis ticks */}
          <div className="flex items-center justify-between mt-4 ml-[180px] pr-[64px]">
            {[0, 20, 40, 60, 80, 100].map((tick) => (
              <span key={tick} className="text-[9px] text-white/15 font-medium">{tick}</span>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-3 mt-3 pt-2.5 border-t border-white/[0.04]">
            <LegendDot color={SEAL_COLORS.ouro} label="Ouro" />
            <LegendDot color={SEAL_COLORS.prata} label="Prata" />
            <LegendDot color={SEAL_COLORS.bronze} label="Bronze" />
            <LegendDot color={SEAL_COLORS.nenhum} label="Sem Selo" />
            <span className="text-[10px] text-white/15 ml-auto font-medium">Total: {municipalities.length}</span>
          </div>
        </div>
      )}
    </div>
  )
}

// ---- NEW: Progress Chart ----

function ProgressChart({ data }: { data: ScorePoint[] }) {
  const w = 500
  const h = 180
  const padL = 35
  const padR = 15
  const padT = 15
  const padB = 30

  // Group by municipality
  const byMuni = useMemo(() => {
    const map = new Map<string, { name: string; points: { score: number; date: string; idx: number }[] }>()
    data.forEach((d, idx) => {
      if (!map.has(d.municipalityId)) {
        map.set(d.municipalityId, { name: d.municipality, points: [] })
      }
      map.get(d.municipalityId)!.points.push({ score: d.score, date: d.date, idx })
    })
    return Array.from(map.values())
  }, [data])

  const lineColors = [C.blue, C.green, C.yellow, C.orange, C.blue, C.green, C.yellow, C.orange]

  // Y-axis: 0-100
  const yTicks = [0, 25, 50, 75, 100]
  const toY = (score: number) => padT + ((100 - score) / 100) * (h - padT - padB)

  return (
    <div className="bg-[#1A1A1A] rounded-3xl p-5 h-full transition-all duration-300 min-h-[240px] border border-white/[0.03]">
      <CardHeader title="PROGRESSO" />

      {data.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-[180px] gap-3">
          <svg viewBox="0 0 200 60" className="w-full max-w-[280px] opacity-[0.08]">
            <path d="M 10 50 Q 50 30, 100 35 T 190 15" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" />
            <circle cx="10" cy="50" r="3" fill="white" />
            <circle cx="100" cy="35" r="3" fill="white" />
            <circle cx="190" cy="15" r="3" fill="white" />
          </svg>
          <p className="text-[11px] text-white/20">Nenhuma análise concluída</p>
        </div>
      ) : (
        <>
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: '180px' }} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Grafico de progresso dos municipios">
            <title>Grafico de progresso dos municipios</title>
            <defs>
              {byMuni.map((_, mi) => (
                <linearGradient key={mi} id={`pg${mi}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={lineColors[mi % lineColors.length]} stopOpacity="0.12" />
                  <stop offset="100%" stopColor={lineColors[mi % lineColors.length]} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>

            {/* Grid lines */}
            {yTicks.map(tick => (
              <line
                key={tick}
                x1={padL} y1={toY(tick)} x2={w - padR} y2={toY(tick)}
                stroke="rgba(255,255,255,0.04)" strokeWidth="1"
              />
            ))}

            {/* Y-axis labels */}
            {yTicks.map(tick => (
              <text
                key={tick}
                x={padL - 8} y={toY(tick) + 3}
                fill="rgba(255,255,255,0.2)" fontSize="9" textAnchor="end" fontWeight="500"
              >
                {tick}
              </text>
            ))}

            {/* Lines per municipality */}
            {byMuni.map((muni, mi) => {
              const color = lineColors[mi % lineColors.length]
              const pts = muni.points.map((p, pi) => ({
                x: padL + (pi / Math.max(data.length - 1, 1)) * (w - padL - padR),
                y: toY(p.score),
              }))

              // Single point
              if (pts.length === 1) {
                return (
                  <g key={mi}>
                    <circle cx={pts[0].x} cy={pts[0].y} r="4" fill={color} opacity="0.9" />
                    <circle cx={pts[0].x} cy={pts[0].y} r="7" fill={color} opacity="0.15" />
                  </g>
                )
              }

              // Build smooth path (Catmull-Rom)
              let pathD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
              for (let i = 0; i < pts.length - 1; i++) {
                const p0 = pts[Math.max(0, i - 1)]
                const p1 = pts[i]
                const p2 = pts[i + 1]
                const p3 = pts[Math.min(pts.length - 1, i + 2)]
                const cp1x = p1.x + (p2.x - p0.x) / 6
                const cp1y = p1.y + (p2.y - p0.y) / 6
                const cp2x = p2.x - (p3.x - p1.x) / 6
                const cp2y = p2.y - (p3.y - p1.y) / 6
                pathD += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
              }

              const fillD = `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${h - padB} L ${pts[0].x.toFixed(1)} ${h - padB} Z`

              return (
                <g key={mi}>
                  <path d={fillD} fill={`url(#pg${mi})`} />
                  <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
                  {pts.map((p, pi) => (
                    <circle key={pi} cx={p.x} cy={p.y} r="3" fill={color} opacity="0.9" />
                  ))}
                </g>
              )
            })}

            {/* X-axis date labels */}
            {data.length <= 12 ? (
              data.map((d, i) => {
                const x = padL + (i / Math.max(data.length - 1, 1)) * (w - padL - padR)
                return (
                  <text
                    key={i}
                    x={x} y={h - 6}
                    fill="rgba(255,255,255,0.2)" fontSize="8" textAnchor="middle" fontWeight="500"
                  >
                    {d.date}
                  </text>
                )
              })
            ) : (
              // Show every Nth label if too many
              data.filter((_, i) => i % Math.ceil(data.length / 8) === 0 || i === data.length - 1).map((d, _, arr) => {
                const origIdx = data.indexOf(d)
                const x = padL + (origIdx / Math.max(data.length - 1, 1)) * (w - padL - padR)
                return (
                  <text
                    key={origIdx}
                    x={x} y={h - 6}
                    fill="rgba(255,255,255,0.2)" fontSize="8" textAnchor="middle" fontWeight="500"
                  >
                    {d.date}
                  </text>
                )
              })
            )}
          </svg>

          {/* Legend */}
          {byMuni.length > 1 && (
            <div className="flex items-center gap-3 mt-2 pt-2.5 border-t border-white/[0.04] flex-wrap">
              {byMuni.map((muni, mi) => (
                <LegendDot key={mi} color={lineColors[mi % lineColors.length]} label={muni.name} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ---- Existing widgets (kept) ----

function ActivityTimeline({
  analyses,
  kanbanData,
  totalCards,
}: {
  analyses: Props['analyses']
  kanbanData: { name: string; value: number; color: string }[]
  totalCards: number
}) {
  const maxValue = Math.max(...kanbanData.map(d => d.value), 1)
  const timelineItems = analyses.slice(0, 7)

  return (
    <div className="bg-[#1A1A1A] rounded-3xl p-5 h-full flex flex-col transition-all duration-300 min-h-[340px] border border-white/[0.03]">
      <CardHeader title="ATIVIDADE RECENTE" />

      {/* Kanban horizontal bars */}
      {totalCards > 0 && (
        <div className="mb-5">
          <div className="space-y-2">
            {kanbanData.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-[10px] text-white/40 w-[68px] text-right font-semibold shrink-0 tracking-wide">
                  {item.name}
                </span>
                <div className="flex-1 h-[30px] bg-white/[0.03] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full flex items-center justify-end pr-3 transition-all duration-700"
                    style={{
                      width: `${Math.max((item.value / maxValue) * 100, item.value > 0 ? 10 : 0)}%`,
                      backgroundColor: item.color,
                      opacity: 0.9,
                    }}
                  >
                    {item.value > 0 && (
                      <span className="text-[10px] font-bold text-white">{item.value}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {/* X-axis ticks */}
          <div className="flex items-center justify-between mt-2 ml-[80px]">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="text-[9px] text-white/15 font-medium">
                {Math.round((maxValue / 5) * i)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recent analyses list */}
      <div className="flex-1 min-h-0">
        <h4 className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/25 mb-2.5">
          Análises Recentes
        </h4>
        <div className="space-y-0.5">
          {timelineItems.length === 0 ? (
            <p className="text-[11px] text-white/20 py-4 text-center">Nenhuma análise realizada</p>
          ) : (
            timelineItems.map((a) => (
              <Link
                key={a.id}
                href="/dashboard/analyses"
                className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg hover:bg-white/[0.025] transition-colors group cursor-pointer"
              >
                <div
                  className={`w-[6px] h-[6px] rounded-full shrink-0 ${a.status === 'running' ? 'animate-pulse' : ''}`}
                  style={{ backgroundColor: a.status === 'completed' ? C.green : a.status === 'running' ? C.yellow : C.orange }}
                />
                <span className="text-[11px] text-white/60 font-medium truncate flex-1">{a.municipality}</span>
                <span className="text-[10px] text-white/20 shrink-0">{a.date}</span>
                {a.score != null && (
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: a.score >= 70 ? `${C.green}18` : a.score >= 40 ? `${C.yellow}18` : `${C.orange}18`,
                      color: a.score >= 70 ? C.green : a.score >= 40 ? C.yellow : C.orange,
                    }}
                  >
                    {a.score.toFixed(0)}
                  </span>
                )}
                <ArrowUpRight className="w-3 h-3 text-white/0 group-hover:text-white/20 transition-colors shrink-0" />
              </Link>
            ))
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-3 pt-2.5 border-t border-white/[0.04]">
        <LegendDot color={C.green} label="Concluída" />
        <LegendDot color={C.yellow} label="Em Andamento" />
        <LegendDot color={C.orange} label="Falha" />
        <span className="text-[10px] text-white/15 ml-auto font-medium">Total: {analyses.length}</span>
      </div>
    </div>
  )
}

function ScoreOverviewCard({
  avgScore,
  sealData,
  criteriaCount,
}: {
  avgScore: number | null
  sealData: { name: string; value: number }[]
  criteriaCount: number
}) {
  // Pill chart data - simulated for demo
  const pillGroups = useMemo(() => [
    { name: 'Essencial', values: [{ v: 52, c: C.blue }, { v: 81, c: C.green }, { v: 25, c: C.orange }] },
    { name: 'Obrigatório', values: [{ v: 96, c: C.blue }, { v: 48, c: C.green }, { v: 80, c: C.orange }] },
    { name: 'Recomendado', values: [{ v: 34, c: C.blue }, { v: 92, c: C.green }, { v: 67, c: C.orange }] },
  ], [])

  const maxPillVal = Math.max(...pillGroups.flatMap(g => g.values.map(v => v.v)), 1)

  return (
    <div className="bg-[#1A1A1A] rounded-3xl p-5 h-full transition-all duration-300 border border-white/[0.03]">
      <CardHeader title="VISÃO GERAL" />

      {/* Score + Seal row */}
      <div className="flex items-start gap-5 mb-5">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[40px] font-extrabold text-white leading-none tracking-tight">
              {avgScore != null ? avgScore.toFixed(1) : '—'}
            </span>
            <span className="text-[12px] text-white/25 font-semibold">pts</span>
          </div>
          <p className="text-[10px] text-white/25 mt-1 font-medium">Score médio</p>
        </div>

        {/* Seal mini cards */}
        <div className="flex items-center gap-1.5 flex-1">
          {sealData.map((seal, i) => {
            const sealColors: Record<string, string> = {
              'Diamante': '#1A73E8', 'Ouro': '#FBBC04', 'Prata': '#C0C0C0', 'Bronze': '#FBBC04', 'Nenhum': '#555555',
            }
            const clr = sealColors[seal.name] || '#555'
            return (
              <div key={i} className="flex-1 rounded-xl py-2 px-1.5 text-center" style={{ backgroundColor: `${clr}12` }}>
                <p className="text-[15px] font-extrabold text-white">{seal.value}</p>
                <p className="text-[9px] font-semibold" style={{ color: `${clr}88` }}>{seal.name}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Pill/Capsule Chart */}
      <h4 className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/25 mb-3">
        Critérios por Classificação
      </h4>

      <div className="flex items-end justify-around gap-6 h-[140px] mb-2">
        {pillGroups.map((group, gi) => (
          <div key={gi} className="flex items-end gap-[6px] flex-1 justify-center">
            {group.values.map((pill, pi) => (
              <PillBar key={pi} value={pill.v} maxValue={maxPillVal} color={pill.c} maxHeight={115} />
            ))}
          </div>
        ))}
      </div>

      {/* X labels */}
      <div className="flex justify-around mb-3">
        {pillGroups.map((g, i) => (
          <span key={i} className="text-[9px] text-white/25 font-semibold text-center flex-1 tracking-wide">
            {g.name}
          </span>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.04]">
        <div className="flex items-center gap-3.5">
          <LegendDot color={C.blue} label="Conforme" />
          <LegendDot color={C.green} label="Parcial" />
          <LegendDot color={C.orange} label="Não Conforme" />
        </div>
        <span className="text-[10px] text-white/25 font-medium">Total: {criteriaCount}</span>
      </div>
    </div>
  )
}

function PillBar({ value, maxValue, color, maxHeight }: {
  value: number; maxValue: number; color: string; maxHeight: number
}) {
  const height = maxValue > 0 ? Math.max((value / maxValue) * maxHeight, value > 0 ? 28 : 8) : 8
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[9px] font-extrabold text-white/50">{value > 0 ? value : ''}</span>
      <div
        className="w-[26px] rounded-full transition-all duration-500"
        style={{
          height: `${height}px`,
          backgroundColor: color,
          opacity: value > 0 ? 1 : 0.12,
        }}
      />
    </div>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[10px] text-white/35 font-medium">
      <span className="w-[6px] h-[6px] rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}
