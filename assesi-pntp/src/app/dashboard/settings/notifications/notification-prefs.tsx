'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Bell, BarChart3, AlertTriangle, Columns3, MessageSquare, Mail, Monitor } from 'lucide-react'
import { updateNotificationPreferences } from '../actions'

function ToggleSwitch({ checked, onChange, disabled }: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-assesi-green' : 'bg-white/[0.10]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

interface NotifItem {
  key: string
  label: string
  description: string
  icon: React.ElementType
  color: string
}

const IN_APP_ITEMS: NotifItem[] = [
  { key: 'analysis_completed', label: 'Análise concluída', description: 'Quando uma análise de município é finalizada', icon: BarChart3, color: 'text-assesi-green' },
  { key: 'analysis_failed', label: 'Análise com erro', description: 'Quando uma análise falha durante a execução', icon: AlertTriangle, color: 'text-assesi-orange' },
  { key: 'card_status_changed', label: 'Card movido no Kanban', description: 'Quando um card de correção muda de status', icon: Columns3, color: 'text-assesi-blue' },
  { key: 'new_message', label: 'Nova mensagem', description: 'Quando você recebe uma nova mensagem', icon: MessageSquare, color: 'text-assesi-yellow' },
]

export function NotificationPrefs({ initialPreferences }: {
  initialPreferences: Record<string, boolean>
}) {
  const [prefs, setPrefs] = useState(initialPreferences)
  const [saving, setSaving] = useState(false)

  const allInAppEnabled = IN_APP_ITEMS.every(item => prefs[item.key] !== false)

  async function handleToggle(key: string, value: boolean) {
    const newPrefs = { ...prefs, [key]: value }
    setPrefs(newPrefs)
    setSaving(true)

    const result = await updateNotificationPreferences(newPrefs)
    if (result?.error) {
      setPrefs(prefs)
      toast.error(result.error)
    }
    setSaving(false)
  }

  async function handleToggleAll(value: boolean) {
    const newPrefs = { ...prefs }
    IN_APP_ITEMS.forEach(item => { newPrefs[item.key] = value })
    setPrefs(newPrefs)
    setSaving(true)

    const result = await updateNotificationPreferences(newPrefs)
    if (result?.error) {
      setPrefs(prefs)
      toast.error(result.error)
    } else {
      toast.success(value ? 'Todas ativadas' : 'Todas desativadas')
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* In-app notifications */}
      <Card className="border-white/[0.06] bg-[#161616]">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Monitor className="w-4 h-4 text-white/40" strokeWidth={1.5} />
              No aplicativo
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-white/30">
                {allInAppEnabled ? 'Todas ativas' : 'Personalizado'}
              </span>
              <ToggleSwitch
                checked={allInAppEnabled}
                onChange={handleToggleAll}
                disabled={saving}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {IN_APP_ITEMS.map((item) => {
              const enabled = prefs[item.key] !== false
              return (
                <div key={item.key} className={`flex items-center justify-between rounded-xl px-3 py-3 transition-colors duration-150 ${
                  enabled ? 'bg-white/[0.02]' : ''
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-150 ${
                      enabled ? 'bg-white/[0.06]' : 'bg-white/[0.03]'
                    }`}>
                      <item.icon className={`w-4 h-4 transition-colors duration-150 ${enabled ? item.color : 'text-white/20'}`} strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className={`text-sm font-medium transition-colors duration-150 ${enabled ? 'text-white/80' : 'text-white/40'}`}>{item.label}</p>
                      <p className="text-[11px] text-white/25">{item.description}</p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={enabled}
                    onChange={(val) => handleToggle(item.key, val)}
                    disabled={saving}
                  />
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Email notifications - coming soon */}
      <Card className="border-white/[0.06] bg-[#161616] opacity-50 pointer-events-none">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="w-4 h-4 text-white/30" strokeWidth={1.5} />
              E-mail
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-white/30 font-normal">Em breve</span>
            </CardTitle>
            <ToggleSwitch checked={false} onChange={() => {}} disabled />
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-white/20">Receba um resumo diário por e-mail com atualizações de análises e mensagens.</p>
        </CardContent>
      </Card>
    </div>
  )
}
