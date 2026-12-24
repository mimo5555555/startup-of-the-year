# The website's policy pages

Paymob, like the card schemes behind it, asks a merchant's website for contact details, a refund policy, terms and a privacy policy
before it switches payments on. Players and parents need them too. The game has four, in English and Arabic:

| Page | English | Arabic |
|---|---|---|
| Contact | `/contact` | `/ar/contact` |
| Refunds and cancellations | `/refunds` | `/ar/refunds` |
| Terms of use | `/terms` | `/ar/terms` |
| Privacy policy | `/privacy` | `/ar/privacy` |

They are linked from the first screen, from Settings (under "About Language World") and beside the Goen packs at the shrine (refunds and
terms). Each opens in a new tab, so the game stays where it was.

## How they are made

* The text and the page template live in `apps/mobile/src/legal/pages.ts`. They are plain HTML with no script and the device's own fonts,
  so a page opens at once and never loads the game.
* `apps/mobile/src/legal/site.ts` is a Vite plugin:
  - the dev server answers the addresses above itself;
  - a build writes the eight files to `dist/legal/` (`legal/privacy.html`, `legal/ar/privacy.html`, …);
  - `vercel.json` rewrites the clean addresses to those files.
* The date at the top of every page is `UPDATED` in `pages.ts`. Change it whenever the text changes.

## The business's details (set them before asking Paymob to review the site)

They come from the environment the build runs in, never from the code (nothing personal is committed). In Vercel → the project →
Settings → Environment Variables (Production), then redeploy:

| Variable | Shown as | Notes |
|---|---|---|
| `BUSINESS_NAME` | who runs Language World (contact page, terms, every footer) | the registered business or the person selling |
| `BUSINESS_ADDRESS` | the address (contact page) | one line |
| `BUSINESS_PHONE` | the phone number (contact page, footers) | digits, spaces, `+`, `-`, brackets |
| `GOEN_SUPPORT_EMAIL` | the e-mail address (contact, refunds, terms, privacy, footers) | the same address the shop shows for refunds |

A missing detail is simply left out. With none of them, the contact page says the details are coming, and the pages point to it instead of
an e-mail address. A value that is not an e-mail address or a phone number is ignored.

## What the pages promise (review these)

These are drafts written to match how the game works. **Have them reviewed by a lawyer before relying on them**, and change any of these
choices in `pages.ts`:

* **Refunds:** any Goen pack can be refunded within **14 days** of buying it, for any reason. The request is made by e-mail with the
  recovery code, and a parent can ask for a child's purchase made without permission. Double or failed charges are refunded in full.
  The refunded pack's Goen are taken back, never below zero, and items already bought stay.
* **Replies:** "usually within a few working days".
* **Terms:** Goen have no cash value and cannot be transferred. Prices may change, but never for a pack already bought. The game is
  provided as it is, without taking away consumer-protection rights. The governing law is that of the **Arab Republic of Egypt**.
* **Privacy:** no account, no advertising, no tracking. The page lists everything that leaves the device:
  - the browser's speech recognition;
  - the AI calls and Koko's typed questions (sent to Anthropic, not stored);
  - Paymob payments (no name, e-mail or phone sent);
  - the purchase records kept under a random account number (Upstash);
  - the shared world: name, look, position and messages, through our server in Germany (`api/world.ts`, not stored); voice goes directly
    between the players;
  - the per-address request limits held in memory;
  - Vercel's hosting logs;
  - Google Fonts in the game.
* **Children:** an age group only, a grown-up question before any payment, and the AI told when a player is under 18.
* **Not covered:** taxes and VAT. Add a line if the business charges VAT.

## Keeping them true

The privacy policy must match the code. When something new leaves the device (a new API, analytics, another provider, a new field sent to
the AI), update the privacy page in both languages and the date. `apps/mobile/test/legal-pages.test.ts` checks:

* that every company that receives data is named;
* that the prices are the server's (`PAYMOB_PACKS`);
* that the business's details are escaped;
* that links go only to our pages, mail or https;
* that the Arabic never guesses the reader's gender.

`tools/e2e/game/legal.mjs` (EN and AR) opens the pages and the links in the real UI.

The in-game "About Language World" text in Settings says the same in short: the progress stays on the device, and the privacy policy lists
what leaves it.
