'use client'

// Reopens the cookie banner so a visitor can change or withdraw their choice.
// The banner itself lives in components/analytics/Analytics.tsx.
export function CookieSettingsLink({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event('abs-open-consent'))}
      style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer', textDecoration: 'underline' }}
    >
      {label}
    </button>
  )
}
