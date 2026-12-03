# Privacy policy requirements and landing dependency (meta-dm)

Prepared on 02-12-2026 for Meta's App Review. **Nothing published.** Where and when to publish it is Luis's decision.

## What Meta asks for

- **Privacy Policy URL** (App settings → Basic): public, reachable without login, describing what the app does with
  Instagram data. Required for App Review and to switch the app to Live.
- **User data deletion**: a "Data Deletion Instructions URL" (a page explaining how to ask for deletion) or a
  callback. The instructions page is enough for this app, which keeps no profiles.
- **App icon, category, contact email** and, for App Review, a screencast of the flow (comment TRAMPA → private reply
  → link) and a note on how each permission is used.

## Where to publish it (needs approval)

Decided by Luis (03-12-2026): **luisguinea.com**. Drafts ready, not published: `site/instagram/privacidad/index.html`
(→ `https://luisguinea.com/instagram/privacidad/`) and `site/instagram/borrar-datos/index.html`
(→ `/instagram/borrar-datos/`), bilingual ES/EN, with placeholders for tax id, address and contact email (the legal
details are never copied here). Publishing means filling the placeholders, removing the draft banner and `noindex`,
and adding the two paths to the site build's allowlist, which belongs to the funnel work: coordinate there, do not
change the build from this side. Fallback host if needed: `lcguinea.github.io/<app>/privacy.html`.

## What the policy must say (facts about this app)

| Topic | Fact |
|---|---|
| Controller | Luis Carlos Guinea Moctezuma + a privacy contact email (GDPR art. 13.1.a: identity and contact details). NIF and address are already public in §1 «Prestador del servicio» of luisguinea.com/formacion/condiciones/ (LSSI art. 10); the drafts can link there instead of repeating them — Luis decides |
| Data received | When someone comments on or messages @soyluisguinea: Instagram-scoped user id, comment or message id, the text (to check for the keyword) |
| Use | Only to send the requested reply (the guide link) and a public reply to the comment |
| Text | Read once in memory to check for the keyword; **never stored** |
| Ids | Stored only as an irreversible pseudonym (keyed HMAC-SHA256) to avoid duplicate replies and abuse; the id needed to reply is erased once the reply is sent (or when Meta's window closes: 24 h DM, 7 days comment); pseudonyms deleted after **7 days**, at the next clean-up (8 days at most) |
| Statistics | Anonymous daily counters (keyword, comment/DM, result), with no personal data; kept 400 days |
| Account token | The account's own Instagram token (not the users'), stored encrypted (AES-256-GCM) in the Durable Object |
| Logs | Cloudflare Workers Logs: only the Worker's own whitelisted JSON lines (counts, rule ids, outcomes, error codes); automatic invocation logs (which record request URLs) and traces (which record subrequest URLs) are off |
| Alerts | Telegram messages to Luis contain only codes and counts, never ids or texts |
| Processors | Meta Platforms (Instagram API), Cloudflare (hosting). Durable Objects in the **EU jurisdiction** (`DO_JURISDICTION = "eu"`: they run and store data only in the EU; fails closed). To confirm at the first deploy: health shows `"jurisdiction": "eu"`. Cloudflare logs the object id (not its data) outside the jurisdiction for billing |
| Legal basis | Responding to the user's request (they wrote the keyword to receive the guide); legitimate interest for preventing abuse |
| Rights | Access, deletion, objection: by DM to @soyluisguinea or by email; complaint to the AEPD |
| Deletion | Data disappears after 7–8 days without any action needed. On request (promised within 72 h), `scripts/admin.sh erase --username <user>` deletes that person's pseudonyms, cooldowns and daily caps, cancels their pending replies and unlinks their jobs. Kept: the keyed hash of each message id (no link to the person, ≤ 7 days) so a re-delivery is never answered twice; hourly rate buckets and anonymous counters |
| Email list | Not part of this app: it's collected on the landing page, with its own consent and policy |

## Draft text

See `site/instagram/` (full pages, ES/EN). They state exactly the facts in the table above.

## Landing dependency (do not modify the funnel from here)

- Activation gate: `https://luisguinea.com/la-trampa-del-streaming/` must answer **200** (on 02-12-2026 it gives
  **404**; the page doesn't exist in the repository yet).
- The landing must pass `utm_source`, `utm_medium` (`comment` or `dm`) and `utm_campaign` from the URL to the
  funnel's `request` call. The funnel already accepts them (`UTM_RE = /^[a-z0-9._-]{1,60}$/`, keys
  source/medium/campaign/content/term).
- Whoever publishes the landing and the funnel (a separate line of work, untracked files `apps-script-trampa/` and
  `tests/support/trampa_*`) tells this side. Only then does the rule go to `enabled: true`.
