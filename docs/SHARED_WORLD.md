# The shared world

Language World is played alone by default, and stays that way: nothing connects anywhere until a learner starts a shared world or
accepts an invitation. A shared world is a private copy of the street for up to six real people who were invited by link or code.
They see each other's name and look, watch each other walk and jump in real time, write to each other and, if each of them turns it on, talk:
a voice is clear close by and fades as they walk apart.

Before this existed, the app had no multiplayer code at all. The AI video calls and the NPCs are characters of the game; two people who
opened the site at the same time were each in their own world, and could not see each other.

## Playing together

1. The button with a small person and a plus under the map (or **Menu > Play with a friend**), then **Start a shared world**. The sheet
   shows an invitation link (Copy, Share) and a ten-letter code.
2. The friend opens the link. The app asks first: **Join** or **Not now**. A new player makes a character first, then gets the same question.
   A code can also be typed or pasted in the same sheet ("Joining with a code").
3. Both are now in the same world. A row appears at the top of the street, and in the homes: **Together · 2** (the connection; opens the
   sheet), **Chat** (with a count of unread lines) and **Voice** (the microphone). It says "Together", not "Friends", so it is never
   mistaken for the AI characters' friendship hearts. On a phone held upright the row has icons only.

The sheet lists everyone in the world: the learner (You) and each other person, tagged **Real person**, with where they are (Here, Inside a
building, Somewhere else), whether their connection dropped (Reconnecting…) and how their voice is heard here (close and clear, quiet, too
far away to hear). Below that: the way to the chat, voice, and **Leave the shared world**.

### Telling people from characters

- Real people have a **teal name tag with a person mark** over their head and a **teal ring** on the ground. No NPC uses that color; NPC
  tags are dark.
- The calls list labels its partners **AI** and says that they are AI characters, not real people, with a button to play with a real
  friend instead.
- Notices say when someone comes into the world or leaves it.

### Messages and voice

- **The chat** opens over the street from its button, from the T key on a computer, or from a new line. The street stays in sight: a phone
  shows the chat along the bottom edge (above the keyboard while writing), a phone held sideways on the left, a computer in the lower left
  corner, where the walking keys go on working outside the box to write in. Escape or the X closes it; what was being written is kept.
  While it is closed, a friend's new line shows on the street for seven seconds, and a tap on it opens the chat.
- **Ready-made lines** in the language being learned stand over the box: hello, how are you, where are you, let's go, one moment, thanks,
  see you later. A tap sends one. Their meaning shows under them, also for the friend who receives one (`net/quickPhrases.ts`).
- **Messages** go to everyone in the world, at most 280 characters each and five every five seconds. A message also floats over the
  writer's avatar for a few seconds. Messages are not saved anywhere: a newcomer sees the last 30 that the relay holds in memory while
  the room is open. A message that was on its way when the connection died is sent again on the next one.
- **Voice** is off until each person turns it on (the browser asks for the microphone first): the microphone button on the street does that
  and then mutes and unmutes; the sheet has the same, and turns it off. Two people hear each other when both have voice on. The sheet shows
  the microphone (on, muted, blocked, no microphone, unsupported), a level meter, and the call state with each person (connecting, how it is
  heard, no connection). Voice goes directly between the two browsers (WebRTC, encrypted), not through the relay, so a call goes on while a
  connection to the relay drops and comes back. If the app gives up reconnecting (after two minutes), voice is turned off and the
  microphone released.
- **Voice by distance** (`net/hearing.ts`): full up to 4 m, then quieter with every step, silent from 30 m on (about a third of a street,
  seven seconds of walking) and between two different places, such as the street and a home. It follows within a second or so, without
  jumps. The call itself goes on, so a friend who comes back is heard at once. iPhones and iPads do not let a page set the volume of a
  sound, so there the voice goes through a Web Audio gain (`net/voicePlayer.ts`).

### Jumping

The button with the arrow above Talk, or the space bar. A jump is about 0.8 m high and 0.7 s long, works while walking, and goes over
nothing: walls, people and counters stay where they are. Friends see it: the position they get counts the jumps (`j`), so a jump that
starts and lands between two positions is still seen once.

## How it works

```
 browser A ──WebSocket── /api/world (relay, memory only) ──WebSocket── browser B
     │                         │  REDIS_URL (optional): links relay instances
     └──────── WebRTC audio (peer to peer; TURN if configured) ────────┘
```

| Part | File |
| --- | --- |
| Protocol, limits, input cleaning | `api/_lib/worldproto.ts` |
| Rooms: join, leave, reconnect grace, rate limits, relaying | `api/_lib/worldhub.ts` |
| Cross-instance bus (Redis pub/sub) | `api/_lib/worldbus.ts` |
| The Vercel function (WebSocket server, origin check, health) | `api/world.ts` |
| The daily job that keeps a free Redis database in use | `api/daily.ts` (`crons` in `vercel.json`) |
| The client connection (reconnects, sends the position ten times a second) | `apps/mobile/src/net/sharedSession.ts` |
| Voice mesh (WebRTC, microphone states, level) | `apps/mobile/src/net/voice.ts` |
| How loud a friend is by distance; playing the voices | `apps/mobile/src/net/hearing.ts`, `voicePlayer.ts` |
| Ready-made lines and their meaning | `apps/mobile/src/net/quickPhrases.ts` |
| App state, invitation links, wiring to the 3D world | `apps/mobile/src/net/shared.ts` |
| Screens: sheet, invitation prompt, notices | `apps/mobile/src/components/SharedWorld.tsx` |
| Screens: the row on the street, the chat, new lines, the invitation button | `apps/mobile/src/components/SharedChat.tsx` |
| Other players in the 3D world; the jump | `packages/world/src/remote.ts`, `jump.ts` |

- A **room** is a random ten-letter code (about 50 bits), so it cannot be guessed; anyone with the link can join while it is open.
- Each tab has a **player id** kept for the tab's life. A dropped connection comes back as the same player within 30 seconds (the
  others see "Reconnecting…" meanwhile); after that, the player has left, and joins again when the app gets through. It tries at once when
  the device is online again or the page is looked at again, otherwise after a wait that grows to 10 seconds, and stops after two minutes
  (**Try again** in the sheet). A reload rejoins the same room.
- A connection that dies without a word (a phone that changed networks) is noticed by the relay after 10 to 20 seconds, and by the app
  within half a minute.
- A connection does not last for ever (see "Running it on Vercel"), so the app **opens the next one before the old one ends**. The new one
  takes over once the relay has welcomed it; messages written in between wait for it. Nobody sees any of this.
- Positions are sent when they change (at most ten times a second) and drawn about 110 ms behind, between the last two received, so
  movement is smooth. Players see each other only in the same place: the same street, or the same room.
- The relay keeps nothing on disk. A room and its last messages disappear a minute after the last person leaves.

## Running it on Vercel

`/api/world` is a Node function that serves WebSockets. That needs **Fluid compute** (on by default for this project). Vercel ends every
WebSocket at the function's `maxDuration` (300 s, `vercel.json`), however lively it is. The relay therefore tells the app in its welcome to
open the next connection after about 230 s (`CONNECTION_LIMIT_S` and `renewAfterMs` in `worldproto.ts`; a unit test compares them with
`vercel.json`). A connection that is cut all the same, for example because a phone froze the page in the background, reconnects by itself
within the grace time, and the others see a short "Reconnecting…".

The relay runs in **Frankfurt** (`regions` in `vercel.json`), nearer to players in Egypt and Europe than the other functions, which stay in
Washington (`iad1`). Every step a player takes goes through the relay, and in a room split between instances through Redis as well, so
the relay belongs near the players and Redis next to the relay: measured on 24 December 2026, Redis answers in 2 to 9 ms from Frankfurt,
and took about 95 ms from Washington. Give the relay one region only: two would split rooms between continents. The privacy page names the
country (`apps/mobile/src/legal/pages.ts`).

### Backend changes this needs (not made silently)

1. **Redis, for reliability (recommended).** Each function instance keeps its own rooms in memory. Two friends whose connections land on
   different instances would be in two different copies of the room and would not see each other. With `REDIS_URL` set, the instances
   share rooms through Redis pub/sub: messages only pass through, and the shared world stores nothing there. Without Redis, the shared
   world works whenever everyone in a room reaches the same instance, which is likely for a few players at a time but not guaranteed.

   To add it: sign in to the Vercel team that owns the project, open the project's **Storage** and choose **Create Storage** >
   **Upstash** > **Upstash for Redis** (or start from its [Marketplace page](https://vercel.com/marketplace/upstash/upstash-kv)): Free
   plan, primary region Frankfurt (`fra1`, or `eu-central-1` at Upstash itself), where the relay runs, no read regions, eviction off. Then
   connect it to the project for Production and Preview with the variable prefix left empty, so the variable is named `REDIS_URL`: the
   project's **Settings** > **Environment Variables** lists it. Redeploy: variables reach new deployments only. The same step adds
   `KV_REST_API_URL` and `KV_REST_API_TOKEN`, with which the Goen purchase records are kept once Paymob is set up (docs/GOEN.md).

   An archived database cannot be connected any more ("reinstall this resource to connect projects"): make a new one.

   A database made at Upstash itself works too, though Vercel does not list it: add its address (`rediss://…`) as `REDIS_URL` on the same
   page; the purchase records need its two REST variables as well. Upstash also makes one in a single request, without an account
   (`POST https://upstash.com/start-redis`). That one is deleted after three days unless somebody opens the link in the reply and claims it
   for their Upstash account (a free account holds one database).

   To check: `GET /api/world` answers `"shared": true, "redis": "connected"`. An instance that has just started finishes connecting first
   (two seconds at most), so `"connecting"` means that it cannot reach Redis; the function's log says why (`[world] redis (pub|sub): …`, at
   most once a minute). One such line (`connect ETIMEDOUT`, `Socket timeout`) just as an idle instance gets a request is no fault: Vercel
   had paused it, so its five-second limits ran out meanwhile, and it connects again at once.

   Plans: the Free plan has 500,000 commands a month. A room whose players are all on one instance costs a handful of commands (opening
   the room, a join, a leave, each message, voice set-up); a room split between instances costs about ten a second per walking player and
   one every two seconds per player standing still. **A Free database that gets no request for about 30 days is deleted**
   ([Upstash's FAQ](https://upstash.com/docs/redis/help/faq): warnings go to the account's address after 15 and 22 days, and a backup is
   kept). The shared world then goes on as if there were no Redis, `GET /api/world` says `"redis": "connecting"`, and a new database has to
   be made and connected.

   A **daily job** prevents that, also when nobody opens a shared world for weeks. Vercel calls `GET /api/daily` once a day, some time
   between 7:00 and 7:59 UTC (`crons` in `vercel.json`; production only; more than once a day makes a deployment on the free plan fail), and
   `api/daily.ts` writes the time into one key, `lw:daily:last` (gone by itself after 60 days without a run). Opening `/api/daily` in a
   browser shows that time as `lastRun`, which is how to see that the job runs by itself: the free plan keeps logs for an hour only. A run
   that worked logs `[daily] redis answered`; when Redis refuses, the run fails with a 503 and the log says why. Vercel lists the job in the
   project under **Schedules** > **Cron Jobs**, with **View Logs** and a button that turns such jobs off. It will move them to its newer
   Schedules by itself after 30 June 2027 ([changelog](https://vercel.com/changelog/vercel-cron-jobs-will-migrate-to-schedules)).
2. **TURN, optional, for voice on strict networks.** Voice first tries a direct connection, helped by public STUN servers (Google's). Some
   mobile and office networks block that; then the call shows "no connection" while text still works. A TURN service (for example
   Cloudflare Calls TURN, Twilio, or a self-hosted coturn) fixes it: set `WORLD_TURN_URLS` (comma-separated `turn:`/`turns:` URLs),
   `WORLD_TURN_USERNAME` and `WORLD_TURN_CREDENTIAL`.
3. **No accounts.** The shared world needs no sign-in: a room is private by its link. Names are the ones learners chose for their
   character.

Other settings: `WORLD_ORIGINS` (extra origins allowed to connect, comma-separated; the site's own origin and localhost always are) and
`WORLD_OFF=1` (turns the relay off; the app then says the shared world cannot be reached).

### How the instances keep one room together

Redis pub/sub keeps nothing: what is said while an instance is not listening never reaches it. So each instance first listens to a
room's channel and then introduces itself: it says who it serves (with the recent messages) and asks the others to do the same. It does so
when a room opens there, whenever its connection to Redis comes back, and when it hears of a player it does not know.

- The first player of a room that is new to an instance is let in once the others have had 0.4 s to answer (1.2 s at most when Redis is slow
  or away), so their first list of people and messages is complete.
- A player who reconnects through another instance is on two for a moment: the newest connection counts, on every instance.
- After an outage of Redis the players meet again by themselves, and messages written meanwhile arrive.

### Limits

- Six people per room (also when they are on different instances), eight connections per network address.
- Messages: 280 characters, five per five seconds per person. Positions: 25 frames a second at most per person.
- Voice is a mesh: everyone with voice on connects to everyone else with voice on. Fine for six; not meant for more.

## Privacy

Through the relay pass: the name and look of each character, positions, messages, and the technical messages that set up a voice call
(which include network addresses). They are held in memory only while the room is open and are never written to disk or logs. Voice
does not pass through the relay. When voice is on, Google's STUN servers see the browser's public IP address, and a TURN server (if
one is configured) relays the encrypted audio. The privacy page says the same.

## Development and tests

```
node tools/world-relay.mjs        # the relay on ws://127.0.0.1:8787/api/world (the Vite dev server proxies /api/world to it)
node tools/world-relay.mjs --limit 40   # the same, ending every connection after 40 s, as Vercel does after 300 s
npx vitest run apps/mobile/test/shared-world.test.ts apps/mobile/test/daily-job.test.ts packages/world/test/remote.test.ts
node tools/e2e/game/world-redis.mjs    # the link between instances over a real Redis, no browser (needs redis-server and openssl)
node tools/e2e/game/shared-world.mjs   # two separate browsers: invite, join, meet, move, jump, chat, voice by distance, reconnect, solo
node tools/e2e/game/shared-world.mjs --relays 2   # Ali and Ibrahim on two relays linked through a local Redis
BASE=https://language-world-mu.vercel.app/ node tools/e2e/game/shared-world.mjs --live   # the deployed site and its own relay
```

The browser test runs two independent Chromium instances (separate profiles) with one relay, or two relays linked through a local Redis.
One of them behaves like an iPhone (the volume of a sound cannot be set), so both ways of turning a voice down are tried, and the test
measures what comes out. A real iPhone has not been tried.
Both players stay in a voice call past the time limit of a connection, and neither screen may show a reconnect or a break in the call; then
the relay is restarted in the middle of the call. With `--live` it plays the same steps on the deployed site (300 s limit, no restart). On
the site without Redis, a live pass shows that everyone reached the same instance that time, not that they always will (see Backend
changes above).

`world-redis.mjs` covers what a browser test meets only by luck: instances that have just started (connections to Redis up to 120 ms apart),
an outage in the middle of a session, a Redis that comes up late, cut connections, and a player who comes back through a third instance. It
also runs the daily job. Its Redis runs with TLS, a user and a password, like the address Upstash gives.
