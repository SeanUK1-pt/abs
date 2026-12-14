import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { Inter, Sora } from 'next/font/google'
import '../../globals.css'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { PromoBanner } from '@/components/layout/PromoBanner'
import { PreviewNotice } from '@/components/layout/PreviewNotice'
import { Analytics } from '@/components/analytics/Analytics'
import { PremiumEffects } from '@/components/ui/PremiumEffects'
import { getLocaleFromParam } from '@/lib/locale'
import { getMainNav, getFooterNav, getSiteSettings, getPromoBanner } from '@/lib/navigation'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const sora = Sora({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-sora' })

export const metadata: Metadata = {
  metadataBase: new URL('https://www.algarveboatsales.com'),
  title: 'Algarve Boat Sales',
  description: 'Premium boat sales in the Algarve, Portugal',
  openGraph: {
    // Default sitewide social-share image — inherited by any page that
    // doesn't set its own openGraph.images (boat detail pages and
    // boat-storage already override this with a more specific image).
    images: ['/media/general-hero-2.png'],
    siteName: 'Algarve Boat Sales',
  },
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale: localeParam } = await params
  const locale = getLocaleFromParam(localeParam)
  const preview = (await draftMode()).isEnabled
  const [mainNav, footerNav, rawSiteSettings, promoBanner] = await Promise.all([
    getMainNav(locale),
    getFooterNav(locale),
    getSiteSettings(),
    getPromoBanner(locale, preview),
  ])
  // The public email address is deliberately not shown anywhere (spam). Strip it
  // here so it is not sent to the browser inside the page data either.
  const siteSettings = rawSiteSettings ? { ...rawSiteSettings, contact_email: undefined } : rawSiteSettings

  return (
    <html lang={locale} className={`${inter.variable} ${sora.variable}`}>
      <body className={inter.className}>
        {promoBanner && <PromoBanner banner={promoBanner} locale={locale} />}
        <Header locale={locale} navItems={mainNav} siteSettings={siteSettings} />
        <main>{children}</main>
        <Footer locale={locale} navItems={footerNav} siteSettings={siteSettings} />
        <PremiumEffects />
        <Analytics locale={locale} />
        {preview && <PreviewNotice locale={locale} />}
      </body>
    </html>
  )
}
