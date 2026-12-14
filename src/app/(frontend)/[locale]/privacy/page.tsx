import { PolicyView } from '@/components/legal/PolicyView'
import { POLICY } from '@/lib/privacyPolicy'
import { privacyAlternates, privacyCanonical } from '@/lib/localePath'

export const dynamicParams = false

export function generateStaticParams() {
  return [{ locale: 'en' }]
}

export function generateMetadata() {
  const p = POLICY.en
  return {
    title: `${p.title} | Algarve Boat Sales`,
    description: p.metaDescription,
    alternates: { canonical: privacyCanonical('en'), languages: privacyAlternates() },
  }
}

export default function PrivacyPage() {
  return <PolicyView locale="en" />
}
