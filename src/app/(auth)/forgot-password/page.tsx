'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { StudyBackground } from '@/components/shared/study-background'

const forgotPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
})

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const parsed = forgotPasswordSchema.safeParse({ email: email.trim() })
    if (!parsed.success) {
      setError(translateError(parsed.error, 'Forgot Password'))
      setMessage(null)
      return
    }

    setLoading(true)
    setError(null)
    setMessage(null)

    try {
      const supabase = createClient()
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL ||
        (process.env.NODE_ENV === 'production'
          ? 'https://revizora.in'
          : typeof window !== 'undefined'
            ? window.location.origin
            : 'http://localhost:3000')
      const redirectTo = `${siteUrl.replace(/\/$/, '')}/reset-password`

      await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo,
      })
    } catch (err) {
      // Don't reveal whether the account exists
    } finally {
      setLoading(false)
      setMessage(
        'If an account exists for this email, a reset link has been sent.'
      )
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-6 bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 overflow-hidden">
      <StudyBackground />
      <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-8 shadow-xl">
        <div className="mb-6">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            Forgot password
          </h1>
          <p className="mt-1 text-sm font-normal text-slate-500 dark:text-slate-400">
            Enter your email to receive a reset link
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
            >
              Email address
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError(null)
              }}
              placeholder="Email address"
              disabled={loading}
              className="text-sm font-normal"
            />
          </div>

          {error && (
            <ErrorMessage
              title={error.title}
              message={error.message}
              action={error.action}
            />
          )}

          {message && (
            <p className="text-sm text-green-700 dark:text-green-400 font-semibold leading-relaxed">
              {message}
            </p>
          )}

          <Button
            type="submit"
            className="w-full mt-2 h-10 text-sm font-semibold"
            disabled={loading}
          >
            {loading ? 'Sending link…' : 'Send reset link'}
          </Button>

          <div className="text-center pt-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            >
              <ArrowLeft className="size-4" />
              Back to login
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
