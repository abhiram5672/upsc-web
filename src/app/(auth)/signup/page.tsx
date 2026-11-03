'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { signUp } from '@/lib/auth'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'

interface SignupPageProps {
  onClose?: () => void
}

export default function SignupPage({ onClose }: SignupPageProps = {}) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [obscure, setObscure] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const handleBack = () => {
    if (typeof onClose === 'function') {
      onClose()
    } else {
      router.push('/login')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim() || !identifier.trim()) {
      setError({
        title: 'Missing information',
        message: 'Fill in your name and email or phone number.',
        action: 'Fill in all fields to create an account.',
      })
      return
    }

    if (password.length < 6) {
      setError({
        title: 'Password too short',
        message: 'Use at least 6 characters.',
        action: 'Use at least 6 characters.',
      })
      return
    }

    setLoading(true)
    setError(null)
    setInfo(null)

    try {
      const data = await signUp({
        identifier: identifier.trim(),
        password,
        displayName: name.trim(),
      })

      setInfo(
        'Account created. If email confirmation is on, check your inbox, then sign in. Otherwise you are signed in already.'
      )

      if (data?.session) {
        setTimeout(() => {
          router.push('/')
          router.refresh()
        }, 1500)
      }
    } catch (err) {
      setError(translateError(err, 'Signup'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6 bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-8 shadow-xl">
        <div className="mb-6">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleBack}
            className="-ml-2 mb-3 h-8 gap-1.5 px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="size-4" />
            <span>Back</span>
          </Button>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            Create account
          </h1>
          <p className="mt-1 text-sm font-normal text-slate-500 dark:text-slate-400">
            Get started with Study Tracker
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="name"
              className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
            >
              Your name
            </label>
            <Input
              id="name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              disabled={loading}
              className="text-sm font-normal"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="identifier"
              className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
            >
              Email or phone number
            </label>
            <Input
              id="identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email or phone number"
              disabled={loading}
              className="text-sm font-normal"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
            >
              Password (min 6 characters)
            </label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={obscure ? 'password' : 'text'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                className="pr-10"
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
          </div>

          {error && (
            <ErrorMessage
              title={error.title}
              message={error.message}
              action={error.action}
            />
          )}

          {info && (
            <p className="text-sm text-green-700 dark:text-green-400 font-semibold leading-relaxed">
              {info}
            </p>
          )}

          <Button
            type="submit"
            className="w-full mt-2 h-10 text-sm font-semibold"
            disabled={loading}
          >
            {loading ? 'Creating account…' : 'Create account'}
          </Button>

          <div className="text-center pt-2">
            <Link
              href="/login"
              className="text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            >
              Already have an account? Sign in
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
