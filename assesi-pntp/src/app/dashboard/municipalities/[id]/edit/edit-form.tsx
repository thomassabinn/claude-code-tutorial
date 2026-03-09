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

interface Municipality {
  id: string
  name: string
  entity_type: string
  state_code: string
  ibge_code: string | null
  portal_url: string
  population: number | null
}

export function EditForm({ municipality }: { municipality: Municipality }) {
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
      updated_at: new Date().toISOString(),
    }

    const { error: updateError } = await supabase
      .from('municipalities')
      .update(data)
      .eq('id', municipality.id)

    if (updateError) {
      setError(updateError.message)
      setLoading(false)
      return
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
        <Link href={`/dashboard/municipalities/${municipality.id}`} className="hover:text-foreground transition-colors">{municipality.name}</Link>
        <span>/</span>
        <span className="text-foreground">Editar</span>
      </div>

      <Card className="border-border/50 bg-card">
        <CardHeader>
          <CardTitle className="text-xl">Editar Município</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="name">Nome do órgão *</Label>
              <Input id="name" name="name" defaultValue={municipality.name} required className="bg-background/50" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="entity_type">Tipo de entidade *</Label>
                <select
                  id="entity_type"
                  name="entity_type"
                  defaultValue={municipality.entity_type}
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
                  defaultValue={municipality.state_code}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="portal_url">URL do portal de transparência *</Label>
              <Input id="portal_url" name="portal_url" type="url" defaultValue={municipality.portal_url} required className="bg-background/50" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ibge_code">Código IBGE</Label>
                <Input id="ibge_code" name="ibge_code" defaultValue={municipality.ibge_code || ''} className="bg-background/50" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="population">População</Label>
                <Input id="population" name="population" type="number" defaultValue={municipality.population || ''} className="bg-background/50" />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" className="bg-assesi-blue hover:bg-assesi-blue/90 text-white font-semibold" disabled={loading}>
                {loading ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
              <Link href={`/dashboard/municipalities/${municipality.id}`}>
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
