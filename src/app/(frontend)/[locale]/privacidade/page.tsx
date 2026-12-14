import { PolicyView } from '@/components/legal/PolicyView'
import { POLICY } from '@/lib/privacyPolicy'
import { privacyAlternates, privacyCanonical } from '@/lib/localePath'

export const dynamicParams = false

export function generateStaticParams() {
  return [{ locale: 'pt' }]
}

export function generateMetadata() {
  const p = POLICY.pt
  return {
    title: `${p.title} | Algarve Boat Sales`,
    description: p.metaDescription,
    alternates: { canonical: privacyCanonical('pt'), languages: privacyAlternates() },
  }
}

export default function PrivacyPage() {
  return <PolicyView locale="pt" />
}
