import type { ReactNode } from 'react'
import styles from '@/app/(frontend)/[locale]/terms-and-conditions/legal.module.css'
import { POLICY } from '@/lib/privacyPolicy'

// Turns the privacy email and the CNPD address in plain text into links.
const LINKABLE = /(privacy@algarveboatgroup\.com|www\.cnpd\.pt)/g
function linkify(text: string): ReactNode[] {
  return text.split(LINKABLE).map((part, i) => {
    if (part === 'privacy@algarveboatgroup.com') return <a key={i} href={`mailto:${part}`}>{part}</a>
    if (part === 'www.cnpd.pt') return <a key={i} href="https://www.cnpd.pt" target="_blank" rel="noopener noreferrer">{part}</a>
    return part
  })
}

export function PolicyView({ locale }: { locale: 'en' | 'pt' }) {
  const p = POLICY[locale]
  return (
    <div className="container">
      <div className={styles.page}>
        <h1>{p.title}</h1>
        <p className={styles.updated}>{p.updatedLabel}: {p.updated}</p>
        {p.sections.map(s => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.blocks.map((b, i) =>
              b.bullets ? (
                <ul key={i}>{b.bullets.map(x => <li key={x}>{linkify(x)}</li>)}</ul>
              ) : (
                <p key={i}>
                  {b.lead && <strong>{b.lead} </strong>}
                  {linkify(b.text || '')}
                </p>
              ),
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
