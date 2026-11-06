'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the real error to console only; never show technical details to users
    console.error('Unhandled global error:', error)
  }, [error])

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Something went wrong - revizora</title>
        <style>{`
          :root {
            color-scheme: light dark;
          }
          body {
            margin: 0;
            padding: 16px;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            background-color: #0B1220;
            color: #ffffff;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
          }
          .card {
            background: rgba(255, 255, 255, 0.08);
            border: 1.2px solid rgba(255, 255, 255, 0.14);
            border-radius: 24px;
            padding: 36px 28px;
            max-width: 440px;
            width: 100%;
            text-align: center;
            box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
            box-sizing: border-box;
          }
          .emoji {
            font-size: 44px;
            line-height: 1;
            margin-bottom: 16px;
          }
          h1 {
            font-size: 22px;
            font-weight: 700;
            margin: 0 0 12px;
            color: #ffffff;
            letter-spacing: -0.01em;
          }
          p {
            font-size: 15px;
            line-height: 1.6;
            margin: 0 0 28px;
            color: #94A3B8;
          }
          .btn-group {
            display: flex;
            gap: 12px;
            flex-direction: column;
          }
          @media (min-width: 480px) {
            .btn-group {
              flex-direction: row;
              justify-content: center;
            }
          }
          button, a {
            box-sizing: border-box;
            height: 44px;
            padding: 0 20px;
            border-radius: 12px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            transition: all 0.15s ease;
          }
          .btn-primary {
            background-color: #2563EB;
            color: #ffffff;
            border: none;
          }
          .btn-primary:hover {
            background-color: #1D4ED8;
          }
          .btn-secondary {
            background: transparent;
            color: #E2E8F0;
            border: 1px solid rgba(255, 255, 255, 0.2);
          }
          .btn-secondary:hover {
            background: rgba(255, 255, 255, 0.05);
          }
        `}</style>
      </head>
      <body>
        <main className="card" role="alert">
          <div className="emoji" aria-hidden="true">🛠️</div>
          <h1>Something went wrong on our side</h1>
          <p>
            We&apos;re looking into the issue. Please try again in a few minutes. Your study data is safe.
          </p>
          <div className="btn-group">
            <button
              type="button"
              onClick={() => reset()}
              className="btn-primary"
            >
              Try again
            </button>
            <Link href="/" className="btn-secondary">
              Go to Today
            </Link>
          </div>
        </main>
      </body>
    </html>
  )
}
