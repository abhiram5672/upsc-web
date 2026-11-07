'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Send } from 'lucide-react'
import { SUPPORT_TELEGRAM_URL } from '@/lib/constants/support'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { signIn } from '@/lib/auth'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { StudyBackground } from '@/components/shared/study-background'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [obscure, setObscure] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.trim() || !password) {
      setError({
        title: 'Missing details',
        message: 'Enter your email and password.',
        action: 'Fill in both fields to sign in.',
      })
      return
    }

    setLoading(true)
    setError(null)

    try {
      await signIn({ identifier: email.trim(), password })
      router.push('/')
      router.refresh()
    } catch (err) {
      setError(translateError(err, 'Login'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-6 bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 overflow-hidden">
      <StudyBackground />
      <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-8 shadow-xl">
        <div className="mb-6 text-center">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-primary">
            <span className="inline-block relative pb-1">
              revizora
              <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-primary/80" />
            </span>
          </h1>
          <p className="mt-1 text-sm font-normal text-slate-500 dark:text-slate-400">
            Sign in to continue
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
            >
              Email
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              disabled={loading}
              className="text-sm font-normal"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
            >
              Password
            </label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={obscure ? 'password' : 'text'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="pr-10 text-sm font-normal"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setObscure(!obscure)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none"
                tabIndex={-1}
                aria-label="Toggle password visibility"
              >
                {obscure ? (
                  <Eye className="size-4" />
                ) : (
                  <EyeOff className="size-4" />
                )}
              </button>
            </div>
            <div className="flex justify-end pt-1">
              <Link
                href="/forgot-password"
                className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          {error && (
            <ErrorMessage
              title={error.title}
              message={error.message}
              action={error.action}
            />
          )}

          <Button
            type="submit"
            className="w-full mt-2 h-10 text-sm font-semibold"
            disabled={loading}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>

          <div className="text-center pt-2">
            <Link
              href="/signup"
              className="text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            >
              New here? Create an account
            </Link>
          </div>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800/80">
          <a
            href={SUPPORT_TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-10 px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-200 border border-primary/25 bg-primary/10 hover:bg-primary/15 text-primary active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <Send className="size-4" />
            <span>Any issues? Ask here</span>
          </a>
        </div>
      </div>
    </div>
  )
}
