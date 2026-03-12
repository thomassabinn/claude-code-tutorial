'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Server, Database, Building2, BarChart3, Users, FileText, CheckCircle2, XCircle, Cpu, Zap, AlertTriangle, Trash2 } from 'lucide-react'
import { clearSystemCache } from '../actions'

interface SystemProps {
  stats: {
    municipalities: number
    analyses: number
    users: number
    criteria: number
  }
  apiStatus: {
    firecrawl: boolean
    anthropic: boolean
  }
}

function StatusDot({ active }: { active: boolean }) {
  return (
    <span className="relative flex h-2.5 w-2.5">
      {active && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-assesi-green opacity-50" />}
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${active ? 'bg-assesi-green' : 'bg-assesi-orange'}`} />
    </span>
  )
}

export function SystemClient({ stats, apiStatus }: SystemProps) {
  const [clearing, setClearing] = useState(false)

  async function handleClearCache() {
    if (!confirm('Limpar todo o cache do sistema?\n\nPáginas HTML e PDFs em cache serão removidos. As próximas análises precisarão buscar os dados novamente.')) return

    setClearing(true)
    const result = await clearSystemCache()
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Cache limpo com sucesso')
    }
    setClearing(false)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Engine info — hero card */}
      <Card className="border-white/[0.06] bg-[#161616] overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-assesi-blue via-assesi-green to-assesi-yellow" />
        <CardContent className="pt-5">
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Engine', value: 'v3.0.0', icon: Cpu, accent: 'text-assesi-blue' },
              { label: 'AI Model', value: 'Haiku 4.5', icon: Zap, accent: 'text-assesi-green' },
              { label: 'Região', value: 'sa-east-1', icon: Database, accent: 'text-white/40' },
              { label: 'Framework', value: 'Next.js 16', icon: Server, accent: 'text-white/40' },
            ].map(({ label, value, icon: Icon, accent }) => (
              <div key={label} className="rounded-xl bg-white/[0.03] border border-white/[0.05] px-4 py-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <Icon className={`w-3.5 h-3.5 ${accent}`} strokeWidth={1.5} />
                  <p className="text-[10px] text-white/30 uppercase tracking-wider font-medium">{label}</p>
                </div>
                <p className="text-sm font-semibold text-white/80 font-mono">{value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* API Status */}
      <Card className="border-white/[0.06] bg-[#161616]">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Zap className="w-4 h-4 text-white/40" strokeWidth={1.5} />
            Integrações
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { label: 'Firecrawl', description: 'Cloud scraping para análises', active: apiStatus.firecrawl },
              { label: 'Anthropic', description: 'AI Verifier (Claude Haiku)', active: apiStatus.anthropic },
            ].map(({ label, description, active }) => (
              <div key={label} className={`flex items-center justify-between rounded-xl px-4 py-3 border transition-colors ${
                active ? 'bg-assesi-green/[0.04] border-assesi-green/10' : 'bg-white/[0.02] border-white/[0.05]'
              }`}>
                <div className="flex items-center gap-3">
                  <StatusDot active={active} />
                  <div>
                    <p className="text-sm font-medium text-white/80">{label}</p>
                    <p className="text-[11px] text-white/25">{description}</p>
                  </div>
                </div>
                <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium ${
                  active ? 'bg-assesi-green/15 text-assesi-green' : 'bg-assesi-orange/15 text-assesi-orange'
                }`}>
                  {active ? 'Ativo' : 'Inativo'}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Platform stats */}
      <Card className="border-white/[0.06] bg-[#161616]">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-white/40" strokeWidth={1.5} />
            Plataforma
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Municípios', value: stats.municipalities, icon: Building2, color: 'text-assesi-blue' },
              { label: 'Análises', value: stats.analyses, icon: BarChart3, color: 'text-assesi-green' },
              { label: 'Usuários', value: stats.users, icon: Users, color: 'text-assesi-yellow' },
              { label: 'Critérios PNTP', value: stats.criteria, icon: FileText, color: 'text-white/40' },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="rounded-xl bg-white/[0.03] border border-white/[0.05] px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-white/[0.05] flex items-center justify-center shrink-0">
                  <Icon className={`w-4 h-4 ${color}`} strokeWidth={1.5} />
                </div>
                <div>
                  <p className="text-xl font-bold text-white/80 font-display leading-none">{value}</p>
                  <p className="text-[10px] text-white/30 mt-0.5">{label}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/20 bg-[#161616]">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4 text-destructive" strokeWidth={1.5} />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-medium text-white/80">Limpar cache</h3>
              <p className="text-xs text-white/30 mt-0.5">
                Remove todas as páginas e PDFs em cache. As próximas análises precisarão buscar os dados novamente.
              </p>
              <Button
                variant="destructive"
                size="sm"
                className="mt-3"
                onClick={handleClearCache}
                disabled={clearing}
              >
                {clearing ? 'Limpando...' : 'Limpar cache do sistema'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
