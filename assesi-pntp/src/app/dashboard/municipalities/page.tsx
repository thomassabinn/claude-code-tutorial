import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

const sealConfig: Record<string, { label: string; emoji: string; color: string }> = {
  diamante: { label: 'Diamante', emoji: '💎', color: 'text-assesi-blue' },
  ouro: { label: 'Ouro', emoji: '🥇', color: 'text-assesi-yellow' },
  prata: { label: 'Prata', emoji: '🥈', color: 'text-gray-400' },
  elevado: { label: 'Elevado', emoji: '🏅', color: 'text-purple-400' },
  intermediario: { label: 'Intermediário', emoji: '📊', color: 'text-amber-400' },
  basico: { label: 'Básico', emoji: '📋', color: 'text-orange-400' },
  inicial: { label: 'Inicial', emoji: '🔰', color: 'text-red-400' },
  bronze: { label: 'Bronze', emoji: '🥉', color: 'text-assesi-yellow' },
  inexistente: { label: 'Inexistente', emoji: '⚫', color: 'text-muted-foreground' },
}

const stateNames: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia',
  CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás',
  MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais',
  PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí',
  RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul',
  RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo',
  SE: 'Sergipe', TO: 'Tocantins',
}

export default async function MunicipalitiesPage() {
  const supabase = await createClient()

  const { data: municipalities, error } = await supabase
    .from('municipalities')
    .select('*')
    .order('name', { ascending: true })

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold font-display">Municípios</h2>
          <p className="text-muted-foreground text-sm">
            Gerencie os portais de transparência dos seus municípios
          </p>
        </div>
        <Link
          href="/dashboard/municipalities/new"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-assesi-blue hover:bg-assesi-blue/90 text-white font-semibold rounded-xl transition-all duration-200 hover:shadow-lg hover:shadow-assesi-blue/25 text-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Novo Município
        </Link>
      </div>

      {/* List */}
      {!municipalities || municipalities.length === 0 ? (
        <div className="bg-card rounded-2xl border border-border/50 p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-assesi-blue/10 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-assesi-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold mb-2">Nenhum município cadastrado</h3>
          <p className="text-muted-foreground text-sm mb-4">
            Cadastre seu primeiro município para começar as auditorias.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {municipalities.map((m) => {
            const seal = m.current_seal ? sealConfig[m.current_seal] : null
            return (
              <Link
                key={m.id}
                href={`/dashboard/municipalities/${m.id}`}
                className="bg-card rounded-xl border border-border/50 p-5 hover:border-border hover:bg-card/80 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {/* Entity type icon */}
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      m.entity_type === 'executive' ? 'bg-assesi-blue/10' : 'bg-assesi-green/10'
                    }`}>
                      <span className="text-lg">
                        {m.entity_type === 'executive' ? '🏛️' : '📜'}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-semibold text-foreground group-hover:text-assesi-blue transition-colors">
                        {m.name}
                      </h3>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span>{stateNames[m.state_code] || m.state_code}</span>
                        <span>•</span>
                        <span className="capitalize">{m.entity_type === 'executive' ? 'Executivo' : 'Legislativo'}</span>
                        {m.population && (
                          <>
                            <span>•</span>
                            <span>{m.population.toLocaleString('pt-BR')} hab.</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {/* Score */}
                    {m.current_score != null ? (
                      <div className="text-right">
                        <p className="text-lg font-bold text-foreground">{m.current_score.toFixed(1)}</p>
                        <p className="text-xs text-muted-foreground">pontos</p>
                      </div>
                    ) : (
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Sem análise</p>
                      </div>
                    )}

                    {/* Seal */}
                    {seal && (
                      <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent/50`}>
                        <span>{seal.emoji}</span>
                        <span className={`text-xs font-medium ${seal.color}`}>{seal.label}</span>
                      </div>
                    )}

                    {/* Arrow */}
                    <svg className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
