'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const STATES = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
  'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
]

export default function NewMunicipalityPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const formData = new FormData(e.currentTarget)
    const data = {
      name: formData.get('name') as string,
      entity_type: formData.get('entity_type') as string,
      state_code: formData.get('state_code') as string,
      ibge_code: (formData.get('ibge_code') as string) || null,
      portal_url: formData.get('portal_url') as string,
      population: formData.get('population') ? parseInt(formData.get('population') as string) : null,
    }

    // Insert municipality
    const { data: municipality, error: insertError } = await supabase
      .from('municipalities')
      .insert(data)
      .select()
      .single()

    if (insertError) {
      setError(insertError.message)
      setLoading(false)
      return
    }

    // Auto-assign current user
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('municipality_members').insert({
        municipality_id: municipality.id,
        user_id: user.id,
        role: 'analyst',
        assigned_by: user.id,
      })
    }

    router.push(`/dashboard/municipalities/${municipality.id}`)
    router.refresh()
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/dashboard/municipalities" className="hover:text-foreground transition-colors">Municípios</Link>
        <span>/</span>
        <span className="text-foreground">Novo</span>
      </div>

      <Card className="border-border/50 bg-card">
        <CardHeader>
          <CardTitle className="text-xl">Cadastrar Município</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                {error}
              </div>
            )}

            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="name">Nome do órgão *</Label>
              <Input
                id="name"
                name="name"
                placeholder="Ex: Prefeitura Municipal de São Paulo"
                required
                className="bg-background/50"
              />
            </div>

            {/* Entity type + State */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="entity_type">Tipo de entidade *</Label>
                <select
                  id="entity_type"
                  name="entity_type"
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="executive">Poder Executivo</option>
                  <option value="legislative">Poder Legislativo</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="state_code">Estado *</Label>
                <select
                  id="state_code"
                  name="state_code"
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Selecione...</option>
                  {STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Portal URL */}
            <div className="space-y-2">
              <Label htmlFor="portal_url">URL do portal de transparência *</Label>
              <Input
                id="portal_url"
                name="portal_url"
                type="url"
                placeholder="https://transparencia.municipio.gov.br"
                required
                className="bg-background/50"
              />
            </div>

            {/* IBGE + Population */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ibge_code">Código IBGE</Label>
                <Input
                  id="ibge_code"
                  name="ibge_code"
                  placeholder="Ex: 3550308"
                  className="bg-background/50"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="population">População</Label>
                <Input
                  id="population"
                  name="population"
                  type="number"
                  placeholder="Ex: 12325232"
                  className="bg-background/50"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <Button
                type="submit"
                className="bg-assesi-green hover:bg-assesi-green/90 text-white font-semibold transition-all duration-200"
                disabled={loading}
              >
                {loading ? 'Salvando...' : 'Cadastrar Município'}
              </Button>
              <Link href="/dashboard/municipalities">
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
