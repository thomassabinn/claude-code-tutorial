import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { DeleteButton } from './delete-button'
import { MunicipalityDetailClient } from './municipality-detail-client'
import { AnalysesList } from './analyses-list'

const sealConfig: Record<string, { label: string; emoji: string; color: string; bg: string }> = {
  diamante: { label: 'Diamante', emoji: '💎', color: 'text-assesi-blue', bg: 'bg-assesi-blue/10' },
  ouro: { label: 'Ouro', emoji: '🥇', color: 'text-assesi-yellow', bg: 'bg-assesi-yellow/10' },
  prata: { label: 'Prata', emoji: '🥈', color: 'text-gray-400', bg: 'bg-gray-400/10' },
  elevado: { label: 'Elevado', emoji: '🏅', color: 'text-purple-400', bg: 'bg-purple-400/10' },
  intermediario: { label: 'Intermediário', emoji: '📊', color: 'text-amber-400', bg: 'bg-amber-400/10' },
  basico: { label: 'Básico', emoji: '📋', color: 'text-orange-400', bg: 'bg-orange-400/10' },
  inicial: { label: 'Inicial', emoji: '🔰', color: 'text-red-400', bg: 'bg-red-400/10' },
  bronze: { label: 'Bronze', emoji: '🥉', color: 'text-assesi-yellow', bg: 'bg-assesi-yellow/10' },
  inexistente: { label: 'Inexistente', emoji: '⚫', color: 'text-muted-foreground', bg: 'bg-muted/10' },
}

export default async function MunicipalityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: municipality, error } = await supabase
    .from('municipalities')
    .select('*')
    .eq('id', id)
    .single()

  if (!municipality || error) notFound()

  // Get recent analyses
  const { data: analyses } = await supabase
    .from('analyses')
    .select('id, status, overall_score, seal, created_at')
    .eq('municipality_id', id)
    .order('created_at', { ascending: false })
    .limit(5)

  // Get URL mappings count
  const { count: urlCount } = await supabase
    .from('url_dictionaries')
    .select('*', { count: 'exact', head: true })
    .eq('municipality_id', id)

  // Get criteria count
  const { count: criteriaCount } = await supabase
    .from('pntp_criteria')
    .select('*', { count: 'exact', head: true })

  const seal = municipality.current_seal ? sealConfig[municipality.current_seal] : null

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/dashboard/municipalities" className="hover:text-foreground transition-colors">Municípios</Link>
        <span>/</span>
        <span className="text-foreground">{municipality.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
            municipality.entity_type === 'executive' ? 'bg-assesi-blue/10' : 'bg-assesi-green/10'
          }`}>
            <span className="text-2xl">
              {municipality.entity_type === 'executive' ? '🏛️' : '📜'}
            </span>
          </div>
          <div>
            <h2 className="text-2xl font-bold font-display">{municipality.name}</h2>
            <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
              <span>{municipality.state_code}</span>
              <span>•</span>
              <span className="capitalize">{municipality.entity_type === 'executive' ? 'Executivo' : 'Legislativo'}</span>
              {municipality.population && (
                <>
                  <span>•</span>
                  <span>{municipality.population.toLocaleString('pt-BR')} habitantes</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/municipalities/${id}/edit`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-accent transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Editar
          </Link>
          <DeleteButton id={id} name={municipality.name} />
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-card rounded-xl border border-border/50 p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Score Atual</p>
          <p className="text-2xl font-bold text-foreground font-display">
            {municipality.current_score != null ? municipality.current_score.toFixed(1) : '—'}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Selo</p>
          {seal ? (
            <p className={`text-2xl font-bold font-display ${seal.color}`}>{seal.emoji} {seal.label}</p>
          ) : (
            <p className="text-2xl font-bold text-muted-foreground font-display">—</p>
          )}
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">URLs Mapeadas</p>
          <p className="text-2xl font-bold text-foreground font-display">{urlCount || 0} <span className="text-sm font-normal text-muted-foreground">/ {criteriaCount || 103}</span></p>
        </div>
        <div className="bg-card rounded-xl border border-border/50 p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Análises</p>
          <p className="text-2xl font-bold text-foreground font-display">{analyses?.length || 0}</p>
        </div>
      </div>

      {/* Portal info */}
      <div className="bg-card rounded-xl border border-border/50 p-5 mb-6">
        <h3 className="font-semibold mb-3">Portal de Transparência</h3>
        <a
          href={municipality.portal_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-assesi-blue hover:text-assesi-blue/80 text-sm break-all transition-colors"
        >
          {municipality.portal_url} ↗
        </a>
        {municipality.ibge_code && (
          <p className="text-sm text-muted-foreground mt-2">Código IBGE: {municipality.ibge_code}</p>
        )}
      </div>

      {/* Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Link
          href={`/dashboard/municipalities/${id}/urls`}
          className="bg-card rounded-xl border border-border/50 p-5 hover:border-assesi-yellow/50 transition-all group"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-assesi-yellow/10 flex items-center justify-center">
              <span className="text-lg">🔗</span>
            </div>
            <div>
              <h4 className="font-semibold group-hover:text-assesi-yellow transition-colors">Dicionário de URLs</h4>
              <p className="text-xs text-muted-foreground">Mapear URLs por critério PNTP</p>
            </div>
          </div>
        </Link>

        <Link
          href={`/dashboard/municipalities/${id}/board`}
          className="bg-card rounded-xl border border-border/50 p-5 hover:border-assesi-blue/50 transition-all group"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-assesi-blue/10 flex items-center justify-center">
              <span className="text-lg">📋</span>
            </div>
            <div>
              <h4 className="font-semibold group-hover:text-assesi-blue transition-colors">Quadro de Correções</h4>
              <p className="text-xs text-muted-foreground">Kanban com critérios reprovados</p>
            </div>
          </div>
        </Link>

        <Link
          href={`/dashboard/municipalities/${id}/messages`}
          className="bg-card rounded-xl border border-border/50 p-5 hover:border-assesi-green/50 transition-all group"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-assesi-green/10 flex items-center justify-center">
              <span className="text-lg">💬</span>
            </div>
            <div>
              <h4 className="font-semibold group-hover:text-assesi-green transition-colors">Mensagens</h4>
              <p className="text-xs text-muted-foreground">Comunicação com gestor municipal</p>
            </div>
          </div>
        </Link>

        <MunicipalityDetailClient
          municipalityId={id}
          municipalityName={municipality.name}
        />
      </div>

      {/* Recent Analyses */}
      {analyses && analyses.length > 0 && (
        <AnalysesList analyses={analyses} municipalityId={id} />
      )}
    </div>
  )
}
