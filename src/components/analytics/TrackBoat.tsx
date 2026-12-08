'use client'

import { useEffect } from 'react'
import { setTrackContext, track } from '@/lib/analytics'

// Placed on a boat page: remembers the boat for click/lead events and sends view_item.
export function TrackBoat({ model, brand, condition, category }: { model: string; brand: string; condition?: string; category?: string }) {
  useEffect(() => {
    setTrackContext({ boat_model: model, brand, boat_condition: condition })
    // The consent choice may land a moment after mount, so retry once.
    const send = () => track('view_item', { item_name: model, item_brand: brand, item_category: category })
    send()
    const onConsent = () => send()
    window.addEventListener('abs-consent-granted', onConsent, { once: true })
    return () => {
      setTrackContext(null)
      window.removeEventListener('abs-consent-granted', onConsent)
    }
  }, [model, brand, condition, category])
  return null
}
