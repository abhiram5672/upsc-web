'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { StudyBackground } from '@/components/shared/study-background'

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters.'),
    confirmPassword: z
      .string()
      .min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export default function ResetPasswordPage() {
  const router = useRouter()
  const [checkingSession, setCheckingSession] = useState(true)
  const [hasSession, setHasSession] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [obscurePassword, setObscurePassword] = useState(true)
  const [obscureConfirm, setObscureConfirm] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    const supabase = createClient()

    const checkRecovery = async () => {
      try {
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href)
          const code = url.searchParams.get('code')
          if (code) {
            const { data, error: exchangeError } =
              await supabase.auth.exchangeCodeForSession(code)
            if (!exchangeError && data.session && mounted) {
              setHasSession(true)
              setCheckingSession(false)
              return
            }
          }
        }

        const {
          data: { session },
        } = await supabase.auth.getSession()

        if (mounted) {
          if (session) {
            setHasSession(true)
          }
          setCheckingSession(false)
        }
      } catch {
        if (mounted) {
          setCheckingSession(false)
        }
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) &&
        mounted
      ) {
        setHasSession(true)
        setCheckingSession(false)
      }
    })

    checkRecovery()

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword })
    if (!parsed.success) {
      setError(translateError(parsed.error, 'Reset Password'))
      return
    }

    setLoading(true)
    setError(null)

    try {
      const supabase = createClient()
      const { error: updateError } = await supabase.auth.updateUser({
        password: parsed.data.password,
      })

      if (updateError) {
        setError(translateError(updateError, 'Reset Password'))
        setLoading(false)
        return
      }

      setSuccessMessage(
        'Password reset successfully! Redirecting to your dashboard…'
      )
      setTimeout(() => {
        router.push('/today')
        router.refresh()
      }, 2000)
    } catch (err) {
      setError(translateError(err, 'Reset Password'))
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-6 bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 overflow-hidden">
      <StudyBackground />
      <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-8 shadow-xl">
        {checkingSession ? (
          <div className="py-12 text-center">
            <div className="size-8 mx-auto border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Verifying reset link…
            </p>
          </div>
        ) : !hasSession ? (
          <div className="text-center py-4">
            <div className="mb-4 inline-flex items-center justify-center size-12 rounded-full bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <AlertCircle className="size-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
              This link has expired
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Password recovery links are single-use and expire after a short period.
            </p>
            <div className="space-y-3">
              <Link
                href="/forgot-password"
                className="inline-flex w-full items-center justify-center h-10 px-4 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors"
              >
                Request a new link
              </Link>
              <div>
                <Link
                  href="/login"
                  className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Back to login
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-6">
              <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                Set new password
              </h1>
              <p className="mt-1 text-sm font-normal text-slate-500 dark:text-slate-400">
                Choose a new secure password for your account
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
                >
                  New password
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={obscurePassword ? 'password' : 'text'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (error) setError(null)
                    }}
                    placeholder="At least 6 characters"
                    disabled={loading || !!successMessage}
                    className="pr-10 text-sm font-normal"
                  />
                  <button
                    type="button"
                    onClick={() => setObscurePassword(!obscurePassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none"
                    tabIndex={-1}
                    aria-label="Toggle password visibility"
                  >
                    {obscurePassword ? (
                      <Eye className="size-4" />
                    ) : (
                      <EyeOff className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="confirmPassword"
                  className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
                >
                  Confirm new password
                </label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={obscureConfirm ? 'password' : 'text'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value)
                      if (error) setError(null)
                    }}
                    placeholder="Repeat your password"
                    disabled={loading || !!successMessage}
                    className="pr-10 text-sm font-normal"
                  />
                  <button
                    type="button"
                    onClick={() => setObscureConfirm(!obscureConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none"
                    tabIndex={-1}
                    aria-label="Toggle password visibility"
                  >
                    {obscureConfirm ? (
                      <Eye className="size-4" />
                    ) : (
                      <EyeOff className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <ErrorMessage
                  title={error.title}
                  message={error.message}
                  action={error.action}
                />
              )}

              {successMessage && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-sm text-green-700 dark:text-green-400 font-medium">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              <Button
                type="submit"
                className="w-full mt-2 h-10 text-sm font-semibold"
                disabled={loading || !!successMessage}
              >
                {loading ? 'Updating password…' : 'Update password'}
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
