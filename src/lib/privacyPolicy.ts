/**
 * Privacy and Cookie Policy text (EN + PT). Static on purpose: it is legal text
 * supplied by the business, so it is versioned in git, not editable in the CMS.
 * Update `updated` whenever the wording changes.
 */
export interface PolicyBlock {
  /** Bold lead-in at the start of a paragraph, e.g. "Enquiries." */
  lead?: string
  text?: string
  bullets?: string[]
}
export interface PolicySection {
  heading: string
  blocks: PolicyBlock[]
}
export interface Policy {
  title: string
  metaDescription: string
  updatedLabel: string
  updated: string
  sections: PolicySection[]
}

export const PRIVACY_UPDATED_ISO = '2026-12-14'

export const POLICY: Record<'en' | 'pt', Policy> = {
  en: {
    title: 'Privacy and Cookie Policy',
    metaDescription:
      'How Algarve Boat Sales (ABG Sales Division, Lda) handles your personal data and cookies: enquiries, Google Analytics with consent, Cloudflare spam protection, and your rights.',
    updatedLabel: 'Last updated',
    updated: '14 December 2026',
    sections: [
      {
        heading: '1. Who we are',
        blocks: [
          { text: 'These websites are operated by ABG Sales Division, Lda ("we", "us"), the data controller for personal data collected through them. Registered address: Marina de Lagos, Loja 11, 8600-780 Lagos, Portugal. Privacy contact: privacy@algarveboatgroup.com.' },
          { text: 'This policy covers algarveboatsales.com, grandboats.pt and yamarin.pt. It does not cover our boat rental website, algarveboatrental.com, which is run separately and has its own policy.' },
        ],
      },
      {
        heading: '2. What we collect and why',
        blocks: [
          { lead: 'Enquiries.', text: 'When you send a message through a contact or enquiry form, or by email, phone, or WhatsApp, we receive the details you give us (typically name, email, phone number, the boat you are interested in, and your message). We use them to reply, provide information and quotations, and follow up on your interest in a boat. Legal basis: steps taken at your request before a contract, and our legitimate interest in answering enquiries (GDPR Art. 6(1)(b) and (f)).' },
          { lead: 'Website analytics.', text: 'With your consent, we use Google Analytics 4 to understand how the sites are used (pages viewed, approximate location, device and browser, how you arrived) and to measure whether our advertising leads to enquiries. Legal basis: your consent (Art. 6(1)(a)). If you decline, analytics and advertising measurement cookies are not set.' },
          { lead: 'Security and spam protection.', text: 'Our forms use Cloudflare Turnstile to tell people from automated bots. It may process technical data such as your IP address and browser information. Legal basis: our legitimate interest in keeping the sites secure and free of spam.' },
          { lead: 'Server and technical logs.', text: 'Our hosting providers keep standard logs (IP address, time, pages requested) for security and operation. Legal basis: legitimate interest.' },
        ],
      },
      {
        heading: '3. Cookies',
        blocks: [
          {
            bullets: [
              'Strictly necessary: remember your cookie choice and support site security. No consent is needed.',
              'Analytics and advertising measurement (consent required): Google Analytics 4 cookies (such as _ga and _ga_*), set only after you accept.',
            ],
          },
          { text: 'You can change or withdraw your choice at any time through "Cookie settings" in the footer of each site, or in your browser settings.' },
        ],
      },
      {
        heading: '4. Advertising',
        blocks: [
          { text: 'We advertise through Google Ads. If you consent, Google Analytics data may be used to measure which ads led to an enquiry. We do not run any tracking that connects these sales sites to our rental business, and we do not sell your data.' },
        ],
      },
      {
        heading: '5. Who we share data with',
        blocks: [
          { text: "Only with service providers acting on our behalf: website hosting and email providers, Google (analytics and advertising measurement), and Cloudflare (spam protection). Where data is transferred outside the EEA, it is protected by safeguards such as the EU–US Data Privacy Framework or Standard Contractual Clauses. Where a sale involves the boat's manufacturer or a seller, we share your details with them only as needed to handle your enquiry." },
        ],
      },
      {
        heading: '6. How long we keep data',
        blocks: [
          { text: 'Enquiries: up to 24 months after the last contact, unless a sale or legal obligation requires longer. Analytics data: up to 14 months. Records required by law (such as invoices): as long as the law requires.' },
        ],
      },
      {
        heading: '7. Your rights',
        blocks: [
          { text: 'You may request access, correction, erasure, restriction, portability, or object to processing, and withdraw consent at any time, by emailing privacy@algarveboatgroup.com. You also have the right to complain to the Portuguese data protection authority, the CNPD (www.cnpd.pt).' },
        ],
      },
      {
        heading: '8. Changes',
        blocks: [{ text: 'We may update this policy; the date at the top shows the latest version.' }],
      },
    ],
  },
  pt: {
    title: 'Política de Privacidade e Cookies',
    metaDescription:
      'Como a Algarve Boat Sales (ABG Sales Division, Lda) trata os seus dados pessoais e cookies: pedidos de informação, Google Analytics com consentimento, proteção contra spam Cloudflare e os seus direitos.',
    updatedLabel: 'Última atualização',
    updated: '14 de dezembro de 2026',
    sections: [
      {
        heading: '1. Quem somos',
        blocks: [
          { text: 'Estes sites são operados pela ABG Sales Division, Lda («nós»), responsável pelo tratamento dos dados pessoais recolhidos através dos mesmos. Sede: Marina de Lagos, Loja 11, 8600-780 Lagos, Portugal. Contacto de privacidade: privacy@algarveboatgroup.com.' },
          { text: 'Esta política aplica-se a algarveboatsales.com, grandboats.pt e yamarin.pt. Não abrange o site de aluguer de barcos, algarveboatrental.com, que é gerido separadamente e tem a sua própria política.' },
        ],
      },
      {
        heading: '2. Que dados recolhemos e porquê',
        blocks: [
          { lead: 'Pedidos de informação.', text: 'Quando nos contacta através de um formulário, email, telefone ou WhatsApp, recebemos os dados que nos fornece (normalmente nome, email, telefone, o barco em que está interessado e a sua mensagem). Utilizamo-los para responder, prestar informações e enviar propostas. Fundamento: diligências pré-contratuais a seu pedido e o nosso interesse legítimo em responder a pedidos (RGPD, art. 6.º, n.º 1, alíneas b) e f)).' },
          { lead: 'Estatísticas do site.', text: 'Com o seu consentimento, utilizamos o Google Analytics 4 para perceber como os sites são utilizados e para medir se a nossa publicidade gera pedidos de informação. Fundamento: consentimento (art. 6.º, n.º 1, alínea a)). Se recusar, não são colocados cookies de estatística nem de medição publicitária.' },
          { lead: 'Segurança e proteção contra spam.', text: 'Os nossos formulários usam o Cloudflare Turnstile para distinguir pessoas de robôs. Pode tratar dados técnicos como o endereço IP e informação do navegador. Fundamento: interesse legítimo na segurança dos sites.' },
          { lead: 'Registos técnicos.', text: 'Os nossos prestadores de alojamento mantêm registos normais (IP, hora, páginas pedidas) por motivos de segurança e funcionamento. Fundamento: interesse legítimo.' },
        ],
      },
      {
        heading: '3. Cookies',
        blocks: [
          {
            bullets: [
              'Estritamente necessários: guardam a sua escolha sobre cookies e apoiam a segurança. Não exigem consentimento.',
              'Estatística e medição publicitária (exigem consentimento): cookies do Google Analytics 4 (como _ga e _ga_*), apenas após aceitação.',
            ],
          },
          { text: 'Pode alterar ou retirar a sua escolha a qualquer momento em «Definições de cookies», no rodapé de cada site, ou nas definições do navegador.' },
        ],
      },
      {
        heading: '4. Publicidade',
        blocks: [
          { text: 'Anunciamos através do Google Ads. Com o seu consentimento, os dados do Google Analytics podem ser usados para medir que anúncios originaram um pedido de informação. Não existe qualquer rastreamento que ligue estes sites de venda à nossa atividade de aluguer e não vendemos os seus dados.' },
        ],
      },
      {
        heading: '5. Com quem partilhamos dados',
        blocks: [
          { text: 'Apenas com prestadores de serviços que atuam em nosso nome: alojamento do site e email, Google (estatística e medição publicitária) e Cloudflare (proteção contra spam). Nas transferências para fora do EEE, aplicam-se garantias como o Quadro de Privacidade de Dados UE–EUA ou Cláusulas Contratuais-Tipo. Quando necessário para tratar o seu pedido, podemos partilhar os seus dados com o fabricante ou vendedor do barco.' },
        ],
      },
      {
        heading: '6. Durante quanto tempo guardamos os dados',
        blocks: [
          { text: 'Pedidos de informação: até 24 meses após o último contacto, salvo se uma venda ou obrigação legal exigir mais. Dados de estatística: até 14 meses. Registos exigidos por lei (como faturas): pelo período legal.' },
        ],
      },
      {
        heading: '7. Os seus direitos',
        blocks: [
          { text: 'Pode pedir acesso, retificação, apagamento, limitação, portabilidade ou opor-se ao tratamento, e retirar o consentimento a qualquer momento, através de privacy@algarveboatgroup.com. Tem também direito a apresentar reclamação à CNPD (www.cnpd.pt).' },
        ],
      },
      {
        heading: '8. Alterações',
        blocks: [{ text: 'Podemos atualizar esta política; a data no topo indica a versão mais recente.' }],
      },
    ],
  },
}
