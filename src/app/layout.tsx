import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { ThemeProvider } from '@/context/theme-context'
import { QueryProvider } from '@/providers/query-provider'
import { NotificationProvider } from '@/components/features/notifications/notification-provider'
import { TourProvider } from '@/context/tour-context'
import { ProductTourModal } from '@/components/features/onboarding/product-tour-modal'
import { ServiceWorkerRegister } from '@/components/shared/service-worker-register'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  fallback: [
    'ui-sans-serif',
    'system-ui',
    '-apple-system',
    'Segoe UI',
    'Roboto',
    'Helvetica Neue',
    'Arial',
    'sans-serif',
  ],
})

export const metadata: Metadata = {
  title: 'revizora',
  description: 'Spaced Repetition & revizora for UPSC Civil Services Examination',
  manifest: '/manifest.webmanifest',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} font-sans h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  const params = new URLSearchParams(window.location.search);
                  const modeParam = params.get('mode');
                  const stored = modeParam || localStorage.getItem('upsc_theme_mode') || 'system';
                  const isDark = stored === 'dark' || (stored === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
                  if (isDark) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.backgroundColor = '#0B1220';
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.style.backgroundColor = '#E6ECF5';
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <QueryProvider>
          <ThemeProvider>
            <TourProvider>
              <NotificationProvider>
                <ServiceWorkerRegister />
                {children}
                <ProductTourModal />
              </NotificationProvider>
            </TourProvider>
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
