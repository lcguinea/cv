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
//   reply          { text, link: { url, utm: {source, campaign, content?} }, quickReplies?: [{title, payload}] }
//                  utm_medium is set automatically: "comment" for comment-triggered replies, "dm" for DMs
//   publicReply    comment rules only: short public answer under the comment, sent after the private reply

export const RULES = [
  {
    id: 'guia-trampa',
    enabled: false,
    channels: ['instagram'],
    on: ['dm', 'comment'],
    keywords: ['TRAMPA'],
    match: 'word',
    cooldownHours: 24,
    reply: {
      text: 'Aquí tienes la guía gratuita de La Trampa del Streaming:',
      link: {
        url: 'https://luisguinea.com/la-trampa-del-streaming/',
        utm: { source: 'instagram', campaign: 'trampa-wrapped-2026' },
      },
    },
    publicReply: 'Te la he mandado por mensaje directo 📩',
  },
];
