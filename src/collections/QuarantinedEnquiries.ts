import type { CollectionConfig } from 'payload'

// Enquiries the spam filter held back. They are NOT emailed and NOT counted as
// leads. Review here; if one is genuine, reply to the sender by email/phone.
export const QuarantinedEnquiries: CollectionConfig = {
  slug: 'quarantined-enquiries',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'reason', 'listing_title', 'createdAt'],
    description: 'Messages held by the spam filter. Not emailed, not counted as leads. If one is genuine, contact the sender directly.',
  },
  access: {
    create: ({ req }) => !!req.user,
    read: ({ req }) => !!req.user,
    update: ({ req }) => !!req.user,
    delete: ({ req }) => !!req.user,
  },
  fields: [
    { name: 'reason', type: 'text', admin: { readOnly: true } },
    { name: 'name', type: 'text' },
    { name: 'email', type: 'text' },
    { name: 'phone', type: 'text' },
    { name: 'message', type: 'textarea' },
    { name: 'contact_method', type: 'text', admin: { readOnly: true } },
    { name: 'listing_title', type: 'text', admin: { readOnly: true } },
    { name: 'listing_type', type: 'text', admin: { readOnly: true } },
    { name: 'listing_id', type: 'text', admin: { readOnly: true } },
    { name: 'locale', type: 'text', admin: { readOnly: true } },
    { name: 'ip_hash', type: 'text', admin: { readOnly: true } },
    { name: 'user_agent', type: 'text', admin: { readOnly: true } },
    { name: 'source_url', type: 'text', admin: { readOnly: true } },
    { name: 'reviewed', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
  ],
}
