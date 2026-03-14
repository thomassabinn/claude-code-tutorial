'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Lock, Eye, EyeOff, ShieldCheck, Info } from 'lucide-react'
import { updatePassword } from '../actions'

function PasswordStrength({ password }: { password: string }) {
  if (!password) return null

  let strength = 0
  if (password.length >= 6) strength++
  if (password.length >= 10) strength++
  if (/[A-Z]/.test(password)) strength++
  if (/[0-9]/.test(password)) strength++
  if (/[^A-Za-z0-9]/.test(password)) strength++

  const labels = ['', 'Fraca', 'Regular', 'Boa', 'Forte', 'Excelente']
  const colors = ['', 'bg-destructive', 'bg-assesi-orange', 'bg-assesi-yellow', 'bg-assesi-green', 'bg-assesi-blue']

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
            i <= strength ? colors[strength] : 'bg-white/[0.06]'
          }`} />
        ))}
      </div>
      <p className="text-[11px] text-white/30">{labels[strength]}</p>
    </div>
  )
}

export function AccountForm({ email }: { email: string }) {
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [password, setPassword] = useState('')
  const [changed, setChanged] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const result = await updatePassword(formData)

    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Senha atualizada com sucesso')
      e.currentTarget.reset()
      setPassword('')
      setChanged(true)
      setTimeout(() => setChanged(false), 5000)
    }
    setLoading(false)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Security status */}
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.05] p-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-assesi-green/10 flex items-center justify-center shrink-0">
          <ShieldCheck className={`w-4 h-4 ${changed ? 'text-assesi-green' : 'text-assesi-green/60'}`} strokeWidth={1.5} />
        </div>
        <div>
          <p className="text-sm text-white/70 font-medium">
            {changed ? 'Senha atualizada!' : 'Segurança da conta'}
          </p>
          <p className="text-xs text-white/30">
            Conta vinculada a <span className="text-white/50">{email}</span>
          </p>
        </div>
      </div>

      {/* Change password */}
      <Card className="border-white/[0.06] bg-[#161616]">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Lock className="w-4 h-4 text-white/40" strokeWidth={1.5} />
            Alterar senha
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* New Password */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-white/60 text-xs uppercase tracking-wider">Nova senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Mínimo 6 caracteres"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-white/[0.04] border-white/[0.08] focus:border-assesi-blue/50 pr-10 h-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/50 transition-colors p-1 rounded"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordStrength password={password} />
            </div>

            {/* Confirm Password */}
            <div className="space-y-2">
              <Label htmlFor="confirm_password" className="text-white/60 text-xs uppercase tracking-wider">Confirmar nova senha</Label>
              <div className="relative">
                <Input
                  id="confirm_password"
                  name="confirm_password"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Repita a nova senha"
                  required
                  minLength={6}
                  className="bg-white/[0.04] border-white/[0.08] focus:border-assesi-blue/50 pr-10 h-11"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/50 transition-colors p-1 rounded"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Tips */}
            <div className="rounded-lg bg-white/[0.02] border border-white/[0.04] px-3 py-2.5 flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-white/20 mt-0.5 shrink-0" strokeWidth={1.5} />
              <p className="text-[11px] text-white/25 leading-relaxed">
                Use pelo menos 10 caracteres com letras maiúsculas, números e símbolos para uma senha forte.
              </p>
            </div>

            {/* Submit */}
            <div className="flex items-center gap-3 pt-1">
              <Button type="submit" variant="green" disabled={loading}>
                {loading ? 'Alterando...' : 'Alterar senha'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
