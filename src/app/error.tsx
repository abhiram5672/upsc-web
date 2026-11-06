'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the real error to console only; never show technical details to users
    console.error('Unhandled app error:', error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-50 dark:bg-[#0B1220] text-slate-900 dark:text-white transition-colors">
      <div className="w-full max-w-md rounded-3xl p-8 sm:p-10 text-center border-[1.2px] border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/[0.06] backdrop-blur-xl shadow-[0_8px_32px_0_rgba(11,18,32,0.06)] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.38)]">
        <div className="text-4xl sm:text-5xl mb-4 select-none" aria-hidden="true">
          🛠️
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
          Something went wrong on our side
        </h1>

        <p className="text-[15px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mb-8">
          We&apos;re looking into the issue. Please try again in a few minutes. Your study data is safe.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full sm:w-auto px-6 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-xs transition-all active:scale-[0.98] cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          >
            Try again
          </button>

          <Link
            href="/"
            className="w-full sm:w-auto px-6 h-11 rounded-xl border border-slate-200 dark:border-slate-700/80 hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 font-semibold text-sm transition-all flex items-center justify-center active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          >
            Go to Today
          </Link>
        </div>
      </div>
    </div>
  )
}
