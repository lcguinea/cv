// Auto-reply rules for workers/meta-dm (what ManyChat's keyword / comment automations did).
//
// ManyChat walk (02-12-2026): Instagram @soyluisguinea, free plan, 0 contacts, no keyword/comment automations: nothing
// to migrate. Keyword TRAMPA and the texts below were approved by Luis on 02-12-2026. The rule stays enabled: false
// (and REPLIES = "off" in wrangler.toml) until Luis authorises activation.
//
// Fields:
//   id             short name, appears in logs and counters
//   enabled        must be exactly true to fire
//   accounts       optional list of account ids (entry.id) the rule applies to; omit = every served account
//   channels       ['instagram', 'messenger'] (omit for both)
//   on             ['dm', 'comment'] triggers that fire the rule (omit for both)
//   keywords       words or phrases; case, accents (except ñ), punctuation and a leading # are ignored, so "#TRAMPA"
//                  matches but "trampas" or "#trampadelstreaming" do not
//   match          'word' (default: whole word(s) anywhere) | 'exact' (the whole message)
//   mediaIds       comment rules only: limit to these post/reel ids (omit = any post)
//   payload        instead of keywords: fires on this quick-reply / postback payload
//   cooldownHours  one reply per person and rule within this time (default 24)
//   reply          { text, link: { url, utm: {source, medium?, campaign, content?} }, quickReplies?: [{title, payload}] }
//                  text may contain {link} (the tracked URL goes there); otherwise the link goes after the text.
//                  utm.medium: a string, or {comment, dm} per trigger; omitted = "comment" / "dm"
//   publicReply    comment rules only: short public answer under the comment, sent after the private reply

export const RULES = [
  {
    id: 'guia-trampa',
    enabled: true, // Mission 015 (03-12-2026): activation authorised by Luis; REPLIES in wrangler.toml is the gate
    channels: ['instagram'],
    on: ['dm', 'comment'],
    keywords: ['TRAMPA'],
    match: 'word',
    cooldownHours: 24,
    reply: {
      // Approved copy (Mission 015). {link} is replaced by the tracked URL for the trigger.
      text: '¡Hola! Gracias por tu interés 😊\n\n' +
        'Preparé una guía gratuita sobre las 10 métricas que considero fundamentales para construir una carrera musical ' +
        'independiente con mayor conciencia y criterio.\n\n' +
        'Puedes descargarla aquí:\n\n{link}\n\nEspero que te resulte útil.\n\nLuis',
      link: {
        url: 'https://luisguinea.com/la-trampa-del-streaming/',
        utm: { source: 'instagram', medium: { comment: 'comment_dm', dm: 'direct_dm' }, campaign: 'guia-10-metricas', content: 'trampa' },
      },
    },
    publicReply: '¡Gracias! Te he enviado la guía por mensaje privado 😊',
  },
];
