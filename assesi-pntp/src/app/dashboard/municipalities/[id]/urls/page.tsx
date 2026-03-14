import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { UrlDictionaryClient } from './url-dictionary-client'
import { naturalSortCriterionCode } from '@/lib/sort-utils'

export default async function UrlDictionaryPage({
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

  // Get all criteria ordered by code
  const { data: criteria } = await supabase
    .from('pntp_criteria')
    .select('id, code, description, classification, dimension, dimension_weight, criterion_weight, applies_to, requires_pdf')
    .order('code')

  // Get existing URL mappings for this municipality
  const { data: urlMappings } = await supabase
    .from('url_dictionaries')
    .select('*')
    .eq('municipality_id', id)

  // Filter criteria by entity type and sort numerically
  const entityType = municipality.entity_type
  const filteredCriteria = (criteria || []).filter(c => {
    const appliesTo = c.applies_to as string[]
    return appliesTo.includes('all') || appliesTo.includes(entityType)
  }).sort((a, b) => naturalSortCriterionCode(a.code, b.code))

  // Group criteria by dimension
  const dimensions: Record<string, typeof filteredCriteria> = {}
  for (const c of filteredCriteria) {
    if (!dimensions[c.dimension]) dimensions[c.dimension] = []
    dimensions[c.dimension].push(c)
  }

  // Create a map of criterion_code -> url mapping
  const urlMap: Record<string, { url: string; id: string; status: string }> = {}
  for (const m of urlMappings || []) {
    urlMap[m.criterion_code] = { url: m.url, id: m.id, status: m.status }
  }

  const mappedCount = Object.keys(urlMap).length
  const totalCount = filteredCriteria.length

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/dashboard/municipalities" className="hover:text-foreground transition-colors">Municípios</Link>
        <span>/</span>
        <Link href={`/dashboard/municipalities/${id}`} className="hover:text-foreground transition-colors">{municipality.name}</Link>
        <span>/</span>
        <span className="text-foreground">Dicionário de URLs</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold mb-1 font-display">🔗 Dicionário de URLs</h2>
          <p className="text-muted-foreground">
            Mapeie as URLs do portal de transparência para cada critério PNTP 2025.
          </p>
        </div>
        <Link
          href={`/dashboard/municipalities/${id}`}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-accent transition-colors"
        >
          ← Voltar
        </Link>
      </div>

      {/* Progress bar */}
      <div className="bg-card rounded-xl border border-border/50 p-5 mb-8">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium">Progresso do Mapeamento</span>
          <span className="text-sm text-muted-foreground">
            <span className="text-assesi-green font-bold">{mappedCount}</span> de {totalCount} critérios mapeados
          </span>
        </div>
        <div className="w-full h-3 bg-background rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-assesi-blue to-assesi-green rounded-full transition-all duration-500"
            style={{ width: `${totalCount > 0 ? (mappedCount / totalCount) * 100 : 0}%` }}
          />
        </div>
        <div className="flex items-center gap-6 mt-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-assesi-green" />
            {mappedCount} mapeados
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-muted-foreground/30" />
            {totalCount - mappedCount} pendentes
          </span>
        </div>
      </div>

      {/* Dimensions accordion with auto-crawl */}
      <UrlDictionaryClient
        municipalityId={id}
        portalUrl={municipality.portal_url}
        dimensions={dimensions}
        urlMap={urlMap}
        entityType={entityType}
      />
    </div>
  )
}
