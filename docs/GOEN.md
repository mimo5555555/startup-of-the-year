# ご縁 Goen — the premium currency (stage 1: earned free; stage 2: Goen packs with Stripe or Paymob)

In Japan people toss a 5-yen coin (五円, *go-en*) into the shrine box because *go-en* also means ご縁, "a connection".
The game's second currency is **Goen**: you buy **connections** (new places, seasons, looks, charms), never fluency.

## Principles (never break these)

1. **Yen is earned only by speaking.** Goen never turns into yen, and yen never turns into Goen (stage 1). Goen can never buy a
   conversation pass, stars, chapter progress, objective ticks, hearts or AP.
2. **Everything bought with Goen is more Japanese to use.** A Journey is new conversations; a season is speaking challenges; a
   kimono is worn in the world; a charm protects a speaking streak.
3. **No paid randomness.** No loot boxes or gacha; every Goen item shows exactly what it is and what it costs.
4. **Kids and teens** (age profiles, D28): they earn and spend Goen like adults in stage 1 (it is free); stage 2's real-money
   purchases sit behind a parent gate and never show to them otherwise.
5. **No dead buy button.** Goen is always earned in play. Packs show only when the server is set up (stage 2, below); otherwise the
   Shrine says "Goen packs: coming soon".

## Earning (BALANCE.goen, `@lw/game`)

| Source | Goen | Rule |
|---|---|---|
| Chapter completed (1-8) | +25 | once per chapter (on the chapter's completion, not replayed by old saves) |
| All daily goals done | +5 | once per play day |
| 7-day speaking streak | +20 | each time the streak reaches a multiple of 7 |
| Capstone speech (`matsuri_speech`, Real mode, 5 own lines) | +30 | once |
| Letter Home written | +20 | once |
| Season free-track tiers | as listed in the season | once per tier |
| A Journey's final objective | +20 | once per Journey |

A steady player who finishes the story earns about 400 Goen plus about 20 a week from streaks: enough for the Kyoto Journey
(250) during the story and the season premium track (150) within a few weeks. The economy simulator gains a Goen window test.

## Spending: the Shrine (桜町神社) at the park's torii

The torii in the park (`spot:torii`, x −12, z 10.5) gains a small shrine: a haiden front with a saisen box (お賽銭箱), a bell rope and
an ema rack. Tapping the box (`shrine:box`) opens the **Shrine panel**: the Goen balance, the catalog (cards with picture, name in
JA/EN/AR, price, what it gives, owned/locked), and the **wish ritual** for a chosen item:

1. Toss the coin (the Goen is spent, ledger entry `goen:spend:<itemId>`), the coin sound.
2. 二礼二拍手一礼: bow, bow, clap, clap, bow (five taps in order; a wrong order gets a gentle hint from Hanako, never a penalty).
3. **Make your wish in Japanese** (the speaking moment): a short scenario `shrine_wish` whose line is
   「{wish}ますように。」 (e.g. 京都に行けますように / きれいになれますように / 毎日話せますように), typed or spoken; the chips show
   one model line (assisted). An own line earns nothing extra (it is a ritual, `pay:'none'`), but it counts toward `words.said`.
4. The item unlocks; a culture card on the first visit: **`cc_goen`** (why the 5-yen coin) and **`cc_sanpai`** (shrine manners:
   wash hands at the chōzuya, bow, clap, bow).

Free every day at the shrine: an **omikuji** (おみくじ) fortune slip that teaches one word due for review (大吉/吉/小吉 decide only
the wording; no item or currency is ever random).

## Stage-1 catalog (`GOEN_CATALOG`, `packages/content/src/tokyo/game/goen.ts`)

| id | kind | Goen | Gives |
|---|---|---|---|
| `journey_kyoto` | journey | 250 | The Kyoto Journey (below) |
| `season_autumn_premium` | season | 150 | The premium track of the autumn season |
| `kimono_momiji` | cosmetic | 120 | An autumn-leaf kimono (avatar outfit; worn like the yukata) |
| `room_momiji` | cosmetic | 60 | Autumn room decor set (a placeable piece for the flat or dorm, comfort +1) |
| `ride_sakura` | cosmetic | 50 | Sakura paint for the bike/e-bike |
| `omamori_streak` | charm | 30 | お守り: keeps the speaking streak alive for one missed day (hold at most 2; used automatically) |

## The Kyoto Journey (京都の旅, a content pack)

A panel trip like Hikarigaoka (no 3D town): a Shinkansen ticket at the station (round trip charged up front in **yen** earned by
speaking, ¥3,600 game price), then three conversations over CSS backdrops and a mini-objective set:

* `kyoto_ryokan` — check in at a ryokan with the okami (女将 Fujiwara-san): keigo (いらっしゃいませ、ご予約のお名前は…、お部屋は…),
  your name, nights, dinner time.
* `kyoto_temple` — at a temple: buy an omamori, ask for a goshuin stamp (御朱印), ask about the garden.
* `kyoto_matcha` — a matcha and wagashi café: order, compliment, ask for a recommendation (おすすめ).

Objectives (`journey_kyoto` set, shown on the Quests screen while the Journey is owned): travel there and back, check in with 3+
own lines, the temple, the café, buy a souvenir for a friend. Completion: +20 Goen, keepsake `kp_kyoto`, title `t_kyoto`.
Lexicon: about 40 new words (旅館, 予約, 泊, 御朱印, 抹茶, 庭, お寺, 新幹線…), EN + AR, readings.

## The season pass (季節), stage 1: 秋 Autumn (`season_autumn`)

`SEASONS` data: id, window (real calendar dates; autumn: 15 Oct – 15 Dec), season points (SP) earned by **speaking tasks**
(tracked from the season's start: e.g. 3 conversations with ★★ or more, say 10 autumn words in conversations, buy a seasonal sweet
at Aiko's (new autumn item), visit the shrine, give a gift, work a shift), 8 tiers on two tracks:

* **Free track**: Goen (+10 at tiers 2, 4, 6, 8), a keepsake, an autumn sticker.
* **Premium track** (unlocked with `season_autumn_premium`): the momiji scarf, an autumn room plant, a ride sticker, a title
  `t_momiji`, and the tier-8 keepsake.

The Season screen (from the Quests screen and the Shrine) shows tiers, tasks with progress, and what each track gives. Outside its
window the season shows "next season soon" and nothing is lost.

## Data and integrity

* `GameState.goen = { balance, earned: Record<reasonId, true>, ledger ring, owned: Record<itemId, dayKey>, charms, season: {...} }`
  (versioned through migrate; old saves get an empty Goen state and **no** retroactive grants except chapters already completed,
  which grant their +25 once on load so existing players are not penalised).
* Every earn and spend is an idempotent ledger entry; balance = sum of the ledger (checksum like the yen wallet).

## Stage 2: Goen packs (Stripe Checkout, no sign-in)

**Packs** (set on the server, `api/goen.ts` `PACKS`; the client never sends a price): 120 Goen $0.99 · 650 Goen $4.99 (+50 bonus) ·
1,400 Goen $9.99 (+200 bonus). Shown at the Shrine under the catalog ("Get more Goen") only when the server answers `enabled`.

**Server** (`api/goen.ts`, one Vercel function, no database: Stripe is the record):

* `GET /api/goen` → `{ enabled, test, packs }`.
* `checkout` → a Stripe Checkout Session (`mode: payment`, inline `price_data`, metadata `lw/goen/pack`). A first purchase uses
  `customer_creation: always`, so the account (a Stripe Customer) exists only once someone has paid.
* `claim` (back from Stripe with `?goen_session=cs_…`) → only for a paid session: the **recovery code** and the wallet.
* `wallet` (code) → paid checkouts (refunded or disputed ones listed apart), bought Goen spent, once-items to give back.
* `spend` (code, reports) → counts each report once (hash ring in the customer's metadata); bought Goen beyond what was paid is refused.

**Recovery code** = Crockford base32 of the customer id + 40 bits of HMAC (`GOEN_SECRET`, else derived from the Stripe key), in groups of
four. It proves the account without a lookup; it is shown in Settings > Your purchases (copy button) and typed into "Restore purchases"
on a new device. Anyone with the code can restore the purchases, as with a gift-card code; it cannot be revoked in this stage.

**In the game** (`@lw/game` `paidEvent`, `GoenState.paid`): bought Goen joins the one balance (`goen:buy:<checkout>` entries). A spend
uses **free Goen first**, then bought Goen; the bought part and the item are queued (`outbox`) and sent to the server. `goen_sync` is
idempotent: new paid checkouts add Goen, refunds take it back once (never below 0), bought Goen spent on another device is taken once (by
the running total), once-items bought there become owned here. The first account also queues the once-items already owned, so a restore
gives them back. Free Goen and items bought before the first purchase stay on the device (local-first, like the rest of the save).

**Younger players** (age profile under 18): a grown-up check (a multiplication) before Stripe's page. Bought Goen still never buys yen,
lessons, stars, chapters, objectives, hearts or AP.

**Setup**: in the Vercel project add `STRIPE_SECRET_KEY` (start with the `sk_test_…` key; test card 4242 4242 4242 4242) and redeploy;
optionally `GOEN_SECRET` (16+ random characters). No webhook and no Stripe products are needed. Going live = the live key (test-mode
codes do not open live accounts) + Stripe's own account activation. Refunds are made in the Stripe dashboard; the next sync takes the
Goen back.

**Not in this stage**: app-store payments (iOS/Android apps must use in-app purchase for digital goods), subscriptions, revoking a code,
email receipts beyond Stripe's own.

## Stage 2 with Paymob (Egypt: bank cards and mobile wallets, in pounds)

As soon as any `PAYMOB_*` variable is set, `/api/goen` sells through Paymob instead of Stripe (`api/_lib/paymob.ts`). The game side is the
same as above: one balance, the recovery code, the outbox of spends, restore on a new device, the grown-up check.

**Packs** (`PAYMOB_PACKS`; the client never sends a price): 120 Goen EGP 29 · 650 Goen EGP 145 (+50 bonus) · 1,400 Goen EGP 290 (+200
bonus). Shown without zero piasters and with Latin digits: "EGP 145", «145 ج.م.».

**Server** (`api/goen.ts` routes to `api/_lib/paymob.ts`):

* `GET /api/goen` → `{ enabled, test, provider: 'paymob', packs, support }`, or `problem` naming the first missing setting.
* `checkout` → a Paymob **intention** (`POST /v1/intention/` with the secret key), then the player goes to Paymob's **Unified Checkout**
  page (`/unifiedcheckout/?publicKey=…&clientSecret=…`). The intention carries:
  - the amount in piasters, from the server's own pack, and `payment_methods` = the integration ids;
  - our reference `lw-<account>-<pack>-<nonce>` as `special_reference` (it comes back as the order's `merchant_order_id`);
  - no player details: Paymob requires billing data, so its fields say `NA` and the e-mail is the support address;
  - the callback (`/api/goen?paymob=hook`) and the way back (`/?goen_back=1`).
  A first purchase makes a new random account; later ones send the recovery code, so every pack lands on the same account.
* **Callback** (`POST /api/goen?paymob=hook&hmac=…`, Paymob's "transaction processed callback"):
  - refused (401) unless its HMAC-SHA512 matches: the 20 fields in Paymob's order, signed with the HMAC secret;
  - a paid pack is credited once (keyed by Paymob's transaction id): successful, not pending, not an authorisation, not voided or
    refunded, our reference, exactly the pack's price, in EGP;
  - a refund or a void (the transaction refunded, or a refund transaction naming its parent) marks that pack refunded; the next sync
    takes its Goen back (never below 0).
* `claim` (back from Paymob, or at any later sync) → for a reference that was paid: the recovery code and the wallet; `409 unpaid` until
  the callback has come. With `PAYMOB_API_KEY` set, a claim whose callback is late or lost asks Paymob itself (transaction inquiry by
  our reference).
* `wallet` and `spend` as with Stripe.

**Store** (`api/_lib/goenstore.ts`): Paymob keeps no customer to write on, so a small Redis (Upstash, through its REST API) keeps, per
account, the paid packs (one per transaction, refunds marked), the bought Goen spent and the once-items. Nothing about the player: the
account is a random id and the recovery code is its proof. Test and live keys use separate namespaces (`lw:goen:test`, `lw:goen:live`).
A spend is applied under a short lock, so two devices reporting at once both count.

**In the game** (`apps/mobile/src/game/goenPay.ts`):

* The purchase this device started is kept (a week at most) until it is claimed.
* Back from Paymob, the game claims it: a few tries over about 15 seconds, then "being confirmed". Every later sync (opening the game,
  Settings) tries again, so a page closed before coming back still credits the pack, and so does a kiosk payment made later.
* "The payment did not go through. Nothing was charged." is said at once when Paymob reports a failure (a pending payment is waited for
  instead).
* Settings names the support address for refunds and questions.

**Setup**:

1. A Paymob merchant account. Activation asks for the business documents and a website with contact details, a refund policy, terms and
   a privacy policy. The site has them (docs/LEGAL.md): `/contact`, `/refunds`, `/terms`, `/privacy` and the same under `/ar/`. Set
   `BUSINESS_NAME`, `BUSINESS_ADDRESS` and `BUSINESS_PHONE` (with `GOEN_SUPPORT_EMAIL`, step 5) so the contact page lists them, and
   give Paymob those addresses. Start in test mode.
2. From the Paymob dashboard: the **secret key**, the **public key** and the **HMAC secret** (and, optionally, the **API key**), plus the
   **integration ids** of the card integration and the mobile-wallet integration.
3. In each integration, set the **transaction processed callback** to `https://<your domain>/api/goen?paymob=hook` and the **transaction
   response callback** to `https://<your domain>/?goen_back=1`. Each intention names both as well; the integration's own settings are
   what bring refunds and voids made in the dashboard to the game.
4. Vercel's Marketplace → **Upstash for Redis**, connected to the project (the steps are in docs/SHARED_WORLD.md; the shared world uses the
   same database). It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`; `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` work too.
   The free plan is large enough, and fine for testing. **Take a paid plan before the first real sale**: a free database stops answering
   once the month's 500,000 commands are used up, and one that gets no request for about 30 days is deleted (after two warnings by
   e-mail; the daily job in docs/SHARED_WORLD.md prevents that as long as `REDIS_URL` names the same database). Until it answers again, or
   its backup is restored, nobody's purchases can be read or added.
5. Vercel → Settings → Environment Variables (Production), then redeploy:
   - `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`;
   - `PAYMOB_INTEGRATION_IDS`: the integration ids, separated by commas;
   - `GOEN_SUPPORT_EMAIL`: the address players write to about refunds (it is shown in Settings);
   - optional `PAYMOB_API_KEY` (for the inquiry) and `GOEN_SECRET` (16+ random characters). Without `GOEN_SECRET` the recovery codes
     are derived from the secret key, so a new key would change them: set it before the first real sale.
6. Check `GET /api/goen`: `{"enabled":true,"test":true,"provider":"paymob",…}`. Otherwise `problem` is one of `secret_key`,
   `public_key`, `key_mode` (one test key and one live key), `hmac_secret`, `integration_ids`, `support_email` or `store`.
7. Test card 5123 4567 8901 2346 (or 4111 1111 1111 1111), expiry 01/39, CVV 123; test wallet 01010101010, PIN and OTP 123456.
8. Going live = the live keys and the live integration ids once Paymob has activated the account. Test-mode codes do not open live
   accounts. Refunds are made in the Paymob dashboard; the next sync takes the Goen back.

**Tests**: `apps/mobile/test/goen-paymob.test.ts` (the server against a fake Paymob and a fake Upstash), `goen-pay-client.test.ts` (the
app's side), and `tools/e2e/game/goen-paymob.mjs` (EN and AR: the real UI and the real server code with Paymob's callback signed, a paid
pack, a spend, Settings, a restore, a failure, a late callback, a closed page, a refund, the grown-up check).

**Not in this stage**: Google Play. An Android app on Play has to sell the same packs through Google Play Billing.
