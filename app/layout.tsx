import '@fontsource-variable/inter'
import '@fontsource-variable/source-serif-4'
import '@fontsource-variable/jetbrains-mono'
import './globals.css'
import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'

const siteOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'http://127.0.0.1:3220'

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: 'ATLAS — Карта уровня жизни и путешествий по 50 городам мира',
  description:
    'Живая карта уровня жизни и отпуска в 50 городах мира: аренда, перелёт, свободный остаток, реальная погода и курсы валют.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.atlasTheme;if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch{}",
          }}
        />
        {children}
        <Analytics />
      </body>
    </html>
  )
}
