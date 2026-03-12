'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Key, Plus, Trash2, Eye, EyeOff, Copy, Check } from 'lucide-react'
import { saveApiKey, deleteApiKey } from '../actions'

interface ApiKey {
  id: string
  key_name: string
  key_hint: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

const KEY_OPTIONS = [
  { value: 'firecrawl_api_key', label: 'Firecrawl API Key', description: 'Chave para scraping cloud via Firecrawl' },
  { value: 'anthropic_api_key', label: 'Anthropic API Key', description: 'Chave da API Claude para verificação AI' },
]

export function ApiKeysClient({ apiKeys }: { apiKeys: ApiKey[] }) {
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showValue, setShowValue] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const router = useRouter()

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const result = await saveApiKey(formData)

    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Chave salva com sucesso')
      setShowForm(false)
      router.refresh()
    }
    setLoading(false)
  }

  async function handleDelete(keyId: string) {
    if (!confirm('Tem certeza que deseja remover esta chave?')) return
    setDeletingId(keyId)

    const result = await deleteApiKey(keyId)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Chave removida')
      router.refresh()
    }
    setDeletingId(null)
  }

  function handleCopyHint(hint: string, id: string) {
    navigator.clipboard.writeText(hint)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <Card className="border-white/[0.06] bg-[#161616]">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Key className="w-4 h-4 text-white/40" strokeWidth={1.5} />
              Chaves de API
            </CardTitle>
            {!showForm && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowForm(true)}
                className="gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {/* Existing keys */}
          {apiKeys.length > 0 ? (
            <div className="divide-y divide-white/[0.05] mb-4">
              {apiKeys.map((key) => {
                const keyInfo = KEY_OPTIONS.find(k => k.value === key.key_name)
                return (
                  <div key={key.id} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center">
                        <Key className="w-4 h-4 text-white/30" strokeWidth={1.5} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white/80">
                          {keyInfo?.label || key.key_name}
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="text-xs text-white/30 font-mono">{key.key_hint || '****'}</code>
                          <button
                            onClick={() => handleCopyHint(key.key_hint || '', key.id)}
                            className="text-white/20 hover:text-white/50 transition-colors"
                          >
                            {copiedId === key.id ? (
                              <Check className="w-3 h-3 text-assesi-green" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDelete(key.id)}
                      disabled={deletingId === key.id}
                      className="text-white/30 hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )
              })}
            </div>
          ) : !showForm ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.05] flex items-center justify-center mx-auto mb-3">
                <Key className="w-5 h-5 text-white/20" strokeWidth={1.5} />
              </div>
              <p className="text-sm text-white/40">Nenhuma chave configurada</p>
              <p className="text-xs text-white/25 mt-1">Adicione chaves de API para o engine de análise</p>
            </div>
          ) : null}

          {/* Add form */}
          {showForm && (
            <form onSubmit={handleSave} className="space-y-4 rounded-xl bg-white/[0.03] border border-white/[0.05] p-4">
              <div className="space-y-2">
                <Label htmlFor="key_name">Tipo de chave *</Label>
                <select
                  id="key_name"
                  name="key_name"
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {KEY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="key_value">Valor da chave *</Label>
                <div className="relative">
                  <Input
                    id="key_value"
                    name="key_value"
                    type={showValue ? 'text' : 'password'}
                    placeholder="Cole a chave aqui"
                    required
                    className="bg-background/50 pr-10 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowValue(!showValue)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                  >
                    {showValue ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
                <p className="text-xs text-white/25">A chave será armazenada de forma segura</p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button type="submit" variant="green" size="sm" disabled={loading}>
                  {loading ? 'Salvando...' : 'Salvar chave'}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>
                  Cancelar
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Info card */}
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.05] px-4 py-3">
        <p className="text-xs text-white/30">
          As chaves de API são usadas pelo engine de análise para scraping (Firecrawl) e verificação AI (Claude).
          Quando configuradas aqui, substituem as variáveis de ambiente do servidor.
        </p>
      </div>
    </div>
  )
}
