'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { AnimatedLoginPage } from '@/components/ui/animated-characters-login-page'

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [registerError, setRegisterError] = useState<string | null>(null)
  const [registerLoading, setRegisterLoading] = useState(false)
  const [forgotError, setForgotError] = useState<string | null>(null)
  const [forgotLoading, setForgotLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleLogin(email: string, password: string) {
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError(
        error.message === 'Invalid login credentials'
          ? 'E-mail ou senha inválidos'
          : error.message
      )
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  async function handleRegister(fullName: string, email: string, password: string) {
    setRegisterLoading(true)
    setRegisterError(null)

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    setRegisterLoading(false)

    if (error) {
      setRegisterError(error.message)
      throw error
    }
  }

  async function handleForgotPassword(email: string) {
    setForgotLoading(true)
    setForgotError(null)

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback`,
    })

    setForgotLoading(false)

    if (error) {
      setForgotError(error.message)
      throw error
    }
  }

  return (
    <AnimatedLoginPage
      onSubmit={handleLogin}
      error={error}
      isLoading={loading}
      onRegister={handleRegister}
      registerError={registerError}
      isRegistering={registerLoading}
      onForgotPassword={handleForgotPassword}
      forgotError={forgotError}
      isSendingReset={forgotLoading}
    />
  )
}
