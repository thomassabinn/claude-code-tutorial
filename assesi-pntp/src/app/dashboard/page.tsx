import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // Get municipality count for this user
  const { count: municipalityCount } = await supabase
    .from('municipalities')
    .select('*', { count: 'exact', head: true })

  // Get analysis count
  const { count: analysisCount } = await supabase
    .from('analyses')
    .select('*', { count: 'exact', head: true })

  return (
    <div>
      {/* Welcome */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-1">
          Bem-vindo, {profile?.full_name?.split(' ')[0] || 'Usuário'} 👋
        </h2>
        <p className="text-muted-foreground">
          Aqui está o resumo da transparência dos seus municípios.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatsCard title="Municípios" value={String(municipalityCount || 0)} subtitle="cadastrados" color="blue" />
        <StatsCard title="Análises" value={String(analysisCount || 0)} subtitle="realizadas" color="green" />
        <StatsCard title="Score Médio" value="—" subtitle="pontos" color="yellow" />
        <StatsCard title="Critérios" value="103" subtitle="PNTP 2025" color="orange" />
      </div>

      {/* Empty state or recent activity */}
      {(municipalityCount || 0) === 0 ? (
        <div className="bg-card rounded-2xl border border-border/50 p-12 text-center">
          <div className="w-20 h-20 rounded-2xl bg-assesi-blue/10 flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-assesi-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold mb-2">Nenhum município cadastrado</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Comece cadastrando um município para iniciar a auditoria automática
            de transparência contra os critérios PNTP 2025.
          </p>
          <Link
            href="/dashboard/municipalities/new"
            className="inline-flex items-center gap-2 px-6 py-3 bg-assesi-blue hover:bg-assesi-blue/90 text-white font-semibold rounded-xl transition-all duration-200 hover:shadow-lg hover:shadow-assesi-blue/25"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Cadastrar Município
          </Link>
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-border/50 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Atividade Recente</h3>
            <Link href="/dashboard/municipalities" className="text-sm text-assesi-blue hover:text-assesi-blue/80 transition-colors">
              Ver todos →
            </Link>
          </div>
          <p className="text-muted-foreground text-sm">
            Acesse a página de Municípios para gerenciar seus portais.
          </p>
        </div>
      )}
    </div>
  )
}

function StatsCard({ title, value, subtitle, color }: {
  title: string; value: string; subtitle: string;
  color: 'blue' | 'green' | 'yellow' | 'orange'
}) {
  const colors = {
    blue: { dot: 'bg-assesi-blue', text: 'text-assesi-blue' },
    green: { dot: 'bg-assesi-green', text: 'text-assesi-green' },
    yellow: { dot: 'bg-assesi-yellow', text: 'text-assesi-yellow' },
    orange: { dot: 'bg-assesi-orange', text: 'text-assesi-orange' },
  }
  const c = colors[color]
  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5 hover:border-border transition-colors">
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-2 h-2 rounded-full ${c.dot}`} />
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-bold ${c.text}`}>{value}</span>
        <span className="text-sm text-muted-foreground">{subtitle}</span>
      </div>
    </div>
  )
}
