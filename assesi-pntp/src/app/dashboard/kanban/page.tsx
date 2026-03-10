import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Columns3, ArrowRight } from 'lucide-react'
import Link from 'next/link'

export default async function KanbanPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Load municipalities that have kanban boards (board_cards)
  const { data: municipalities } = await supabase
    .from('municipalities')
    .select('id, name, state_code, entity_type, current_score, current_seal')
    .order('name')

  // Load board card counts per municipality
  const { data: cardCounts } = await supabase
    .from('board_cards')
    .select('municipality_id, status')

  const countByMuni: Record<string, { todo: number; in_progress: number; done: number; total: number }> = {}
  for (const card of cardCounts || []) {
    if (!countByMuni[card.municipality_id]) {
      countByMuni[card.municipality_id] = { todo: 0, in_progress: 0, done: 0, total: 0 }
    }
    countByMuni[card.municipality_id].total++
    if (card.status === 'todo') countByMuni[card.municipality_id].todo++
    if (card.status === 'in_progress') countByMuni[card.municipality_id].in_progress++
    if (card.status === 'done') countByMuni[card.municipality_id].done++
  }

  const munisWithBoards = (municipalities || []).filter(m => countByMuni[m.id]?.total > 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-white">Kanban Global</h1>
          <p className="text-sm text-white/40 mt-1">Acompanhe o progresso de correções por município</p>
        </div>
      </div>

      {munisWithBoards.length === 0 ? (
        <div className="rounded-2xl bg-[#161616] border border-white/[0.06] p-16 flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-white/[0.05] flex items-center justify-center mb-5">
            <Columns3 className="w-6 h-6 text-white/30" strokeWidth={1.5} />
          </div>
          <h2 className="text-lg font-semibold text-white/70 mb-2">Nenhum quadro ativo</h2>
          <p className="text-sm text-white/30 max-w-sm">
            Os quadros Kanban são criados automaticamente ao concluir uma análise PNTP. Acesse um município e inicie uma análise para começar.
          </p>
          <Link
            href="/dashboard/municipalities"
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] text-white/60 hover:text-white hover:bg-white/[0.10] transition-all text-sm"
          >
            Ver Municípios
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {munisWithBoards.map((muni) => {
            const counts = countByMuni[muni.id]
            const pct = counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0

            return (
              <Link
                key={muni.id}
                href={`/dashboard/municipalities/${muni.id}/board`}
                className="rounded-2xl bg-[#161616] border border-white/[0.06] px-6 py-4 flex items-center justify-between hover:bg-[#1A1A1A] hover:border-white/[0.10] transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center">
                    <Columns3 className="w-4 h-4 text-white/40" strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white group-hover:text-white/90">{muni.name}</p>
                    <p className="text-xs text-white/30 mt-0.5">{muni.state_code} · {muni.entity_type}</p>
                  </div>
                </div>

                <div className="flex items-center gap-8">
                  <div className="flex items-center gap-5 text-xs">
                    <span className="text-white/40"><span className="text-white/60 font-medium">{counts.todo}</span> a fazer</span>
                    <span className="text-white/40"><span className="text-yellow-400/80 font-medium">{counts.in_progress}</span> em andamento</span>
                    <span className="text-white/40"><span className="text-green-400/80 font-medium">{counts.done}</span> concluídos</span>
                  </div>

                  <div className="flex items-center gap-3 w-32">
                    <div className="flex-1 h-1.5 rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-green-400/60 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs text-white/30 w-8 text-right">{pct}%</span>
                  </div>

                  <ArrowRight className="w-4 h-4 text-white/20 group-hover:text-white/40 transition-colors" strokeWidth={1.5} />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
