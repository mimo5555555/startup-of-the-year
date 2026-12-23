# The shared world

Language World is played alone by default, and stays that way: nothing connects anywhere until a learner starts a shared world or
accepts an invitation. A shared world is a private copy of the street for up to six real people who were invited by link or code.
They see each other's name and look, watch each other walk in real time, write to each other and, if each of them turns it on, talk.

Before this existed, the app had no multiplayer code at all. The AI video calls and the NPCs are characters of the game; two people who
opened the site at the same time were each in their own world, and could not see each other.

## Playing together

1. **Menu > Play with a friend > Start a shared world.** The sheet shows an invitation link (Copy, Share) and a ten-letter code.
2. The friend opens the link. The app asks first: **Join** or **Not now**. A new player makes a character first, then gets the same question.
   A code can also be typed or pasted in the same sheet ("Joining with a code").
3. Both are now in the same world. A chip on the HUD (Together · 2) shows the connection and opens the sheet. It says "Together", not "Friends", so it is never mistaken for the AI characters' friendship hearts.

The sheet lists everyone in the world: the learner (You) and each other person, tagged **Real person**, with where they are (Here, Inside a
building, Somewhere else), whether their connection dropped (Reconnecting…) and their voice state. Below that: voice, messages, and
**Leave the shared world**.

### Telling people from characters

- Real people have a **teal name tag with a person mark** over their head and a **teal ring** on the ground. No NPC uses that color; NPC
  tags are dark.
- The calls list labels its partners **AI** and says that they are AI characters, not real people, with a button to play with a real
  friend instead.
- Notices say when someone comes into the world or leaves it.

### Messages and voice

- **Messages**: to everyone in the world, at most 280 characters each and five every five seconds. A message also floats over the
  writer's avatar for a few seconds. Messages are not saved anywhere: a newcomer sees the last 30 that the relay holds in memory while
  the room is open.
- **Voice** is off until each person turns it on (the browser asks for the microphone first). Two people hear each other when both have
  voice on. The sheet shows the microphone (on, muted, blocked, no microphone, unsupported), a level meter, and the call state with each
  person (connecting, connected, no connection). Voice goes directly between the two browsers (WebRTC, encrypted), not through the relay.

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
| The client connection (reconnects, sends the position ten times a second) | `apps/mobile/src/net/sharedSession.ts` |
| Voice mesh (WebRTC, microphone states, level) | `apps/mobile/src/net/voice.ts` |
| App state, invitation links, wiring to the 3D world | `apps/mobile/src/net/shared.ts` |
| Screens: HUD chip, sheet, invitation prompt | `apps/mobile/src/components/SharedWorld.tsx` |
| Other players in the 3D world | `packages/world/src/remote.ts` |

- A **room** is a random ten-letter code (about 50 bits), so it cannot be guessed; anyone with the link can join while it is open.
- Each tab has a **player id** kept for the tab's life. A dropped connection comes back as the same player within 30 seconds (the
  others see "Reconnecting…" meanwhile); after that, the player has left. A reload rejoins the same room.
- Positions are sent when they change (at most ten times a second) and drawn about 110 ms behind, between the last two received, so
  movement is smooth. Players see each other only in the same place: the same street, or the same room.
- The relay keeps nothing on disk. A room and its last messages disappear a minute after the last person leaves.

## Running it on Vercel

`/api/world` is a Node function that serves WebSockets. That needs **Fluid compute** (on by default for this project). A WebSocket stays
open at most the function's `maxDuration` (300 s, `vercel.json`); the app then reconnects by itself, as the same player, within the grace
time, and the others only see a short "Reconnecting…".

### Backend changes this needs (not made silently)

1. **Redis, for reliability (recommended).** Each function instance keeps its own rooms in memory. Two friends whose connections land on
   different instances would be in two different copies of the room and would not see each other. With `REDIS_URL` set, the instances
   share rooms through Redis pub/sub (messages only pass through; no keys are stored). To add it: Vercel dashboard > the project >
   **Storage** > **Create Database** > **Upstash for Redis**, Free plan, primary region `iad1` (the functions' region), then connect it to
   the project for Production and Preview with the variable prefix left empty, so the variable is named `REDIS_URL`. Redeploy: variables
   reach new deployments only. `GET /api/world` then answers `"shared": true, "redis": "connected"`; a `"connecting"` that stays means the
   instance cannot reach Redis, and the function's log says why (`[world] redis (pub|sub): …`, at most once a minute). Cost: the Free
   plan has 500,000 commands a month; a room whose players are all on one instance costs a handful of commands (a join, a leave, each
   chat line, voice set-up), a room split between instances about ten a second per walking player and one every two seconds per player
   standing still. Without Redis, the shared world works whenever everyone in a room reaches the same instance, which is likely for a few
   players at a time but not guaranteed.
2. **TURN, optional, for voice on strict networks.** Voice first tries a direct connection, helped by public STUN servers (Google's). Some
   mobile and office networks block that; then the call shows "no connection" while text still works. A TURN service (for example
   Cloudflare Calls TURN, Twilio, or a self-hosted coturn) fixes it: set `WORLD_TURN_URLS` (comma-separated `turn:`/`turns:` URLs),
   `WORLD_TURN_USERNAME` and `WORLD_TURN_CREDENTIAL`.
3. **No accounts.** The shared world needs no sign-in: a room is private by its link. Names are the ones learners chose for their
   character.

Other settings: `WORLD_ORIGINS` (extra origins allowed to connect, comma-separated; the site's own origin and localhost always are) and
`WORLD_OFF=1` (turns the relay off; the app then says the shared world cannot be reached).

### Limits

- Six people per room, eight connections per network address.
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
npx vitest run apps/mobile/test/shared-world.test.ts packages/world/test/remote.test.ts
node tools/e2e/game/shared-world.mjs   # two separate browsers: invite, join, meet, move, chat, voice, reconnect, isolation, solo
node tools/e2e/game/shared-world.mjs --relays 2   # Ali and Ibrahim on two relays linked through a local Redis
BASE=https://language-world-mu.vercel.app/ node tools/e2e/game/shared-world.mjs --live   # the deployed site and its own relay
```

The e2e test runs two independent Chromium instances (separate profiles), one relay or two relays linked through a local Redis. With
`--live` it plays the same steps on the deployed site; instead of restarting a relay, both players stay past the 300 s connection limit
and must come back by themselves. On the site without Redis, a live pass shows that everyone reached the same instance that time, not
that they always will (see Backend changes above).
