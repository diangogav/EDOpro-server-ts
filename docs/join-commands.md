# YGOPro Join Commands — Structure and Handling

How the server interprets the `CTOS_JOIN_GAME` password ("join command"), how rooms
are matched and created from it, and where player/spectator decisions happen.
Evidence references point at the current source; update them if files move.

## 1. Command wire format

```
<config-tokens>[#<room-password>]
```

- The whole string rides the `CTOS_JOIN_GAME` `pass` field: **UTF-16LE, fixed
  `utf16[20]` — silently truncated past 20 characters**. Exactly-20 round-trips
  (no NUL terminator required by `ygopro-msg-encode`).
- `YGOProJoinHandler` splits on `#` and keeps only the first two segments
  (`src/ygopro/room/application/YGOProJoinHandler.ts:51`):
  - `command` = raw segment before the first `#` (case preserved).
  - `password` = segment after the first `#`, or `""`.
- Config tokens are comma-separated inside `command`. For rule resolution they
  are trimmed and lowercased; for room identity they are **not** (see §4).

Examples: `tcg`, `edison#myroom`, `nc,ns,ai#Blackwing`, `m,tt#duel1`.

A room code token (`~` and six base62 characters) is expanded into plain tokens before the split; see §13.

## 2. Join pipeline

```
socket → MessageEmitter (Commands.JOIN_GAME = 18) → YGOProJoinHandler
       → JoinStrategyRegistry.resolve(ctx) → strategy.handle(ctx)
```

Strategy chain, first `matches()` wins
(`src/ygopro/room/application/join-strategies/composeJoinStrategies.ts`):

| # | Strategy | Matches when | Behavior |
|---|----------|--------------|----------|
| 0 | `ChallengeJoinStrategy` | command segment is exactly `ch` (`ch#<16-char code>`); always present | Resolves the code to the room of an accepted challenge, rewrites the join to that room's command and password and hands it to the first matching strategy below. See §12. |
| 1 | `SpeedDuelJoinStrategy` | `speed` among config tokens (see §11); always present | Seats the socket in a Speed Duel room of the **EDOPro** flow, found by name and password or opened on the spot, through the shared `ForeignSpeedDuelRooms` port. Never opens a YGOPro room; refuses the join when the EDOPro flow is not wired. |
| 2 | `AIJoinTokenStrategy` | windbot enabled AND `rawPass` starts with `AIJOIN#` | The bot itself connecting back: consumes a one-shot token, finds the room **by id**, marks the client internal. |
| 3 | `WindBotJoinStrategy` | windbot enabled AND `ai` among config tokens | Creates an AI room, resolves the bot (by name after `#`, or format-scoped random via `resolveBotPool`), fires the bot request. Rejects tag mode. |
| 4 | `ReservedDuelJoinStrategy` | command segment is exactly `rv` (`rv#<16-char reservationId>`); in the base chain, so present with or without windbot | Claims the reservation for the ticket user (`resolvedUserId` required) and opens its room, or sends a later participant to it. See [reserved duels](./reserved-duels.md). |
| 5 | `InviteJoinStrategy` | first command token is `j` (reserved, strict `j,<16-character inviteId>` validation) | Joins one existing public waiting room incarnation with a player seat. Never creates or spectates; ticket authentication remains intact. |
| 6 | `WatchJoinStrategy` | command segment is exactly `w,<digits>` (see §9) | Intentional spectating **by room id**: finds the room via `findById`, gates on an exact password match, marks the socket with watch intent and routes the JOIN. Never creates a room. |
| 7 | `EdoproRoomJoinStrategy` | command segment is exactly `edo,<digits>` (see §10); present when the EDOPro flow is wired | Seats the socket in an existing **EDOPro** room by id, through the shared `ForeignRoomEntry` port. Never creates a room. The room is handed a socket that translates its wire format, so the client keeps speaking YGOPro. |
| 8 | `TicketJoinStrategy` | socket authenticated via WS ticket (`resolvedUserId`) | Shared `findOrCreateRoom` helper (`rankedOverride=true`) — see §5 for the pairing-vs-non-pairing lookup it performs. |
| 9 | `DefaultJoinStrategy` | always | Shared `findOrCreateRoom` helper (`rankedOverride=undefined`) — see §5 for the pairing-vs-non-pairing lookup it performs. Admission is delegated to the room state (§6). |

`InviteJoinStrategy`, `WatchJoinStrategy` and `EdoproRoomJoinStrategy` must sit BEFORE `TicketJoinStrategy`: the ticket strategy
matches on socket auth alone, not command shape, so a ticketed socket sending
`w,1234` would otherwise fall into `findOrCreateRoom` and mint a junk room
literally named `w,1234` instead of watching room 1234.

`SpeedDuelJoinStrategy` heads the whole chain, ahead of the windbot strategies:
a command with the `speed` token is a Speed Duel room whatever else it carries
(`speed,ai` included), and no later strategy may open a YGOPro room from it.

On strategy error: `JOINERROR` frame + `socket.close()`.

`TicketJoinStrategy` and `DefaultJoinStrategy` share one function,
`findOrCreateRoom` (`src/ygopro/room/application/join-strategies/findOrCreateRoom.ts`),
parameterized by `{ rankedOverride }`. The two strategies differ ONLY in that
parameter — the find-or-create logic itself, including the pairing-join
branch described in §5, is identical for both.

## 3. Rule resolution (token catalog)

`YGOProRoom.create` (`src/ygopro/room/domain/YGOProRoom.ts:198-233`) lowercases
each token and applies three tiers from
`src/ygopro/room/domain/RuleMappings.ts`, in order — later tiers overwrite
earlier ones for the same option. Within each tier, tokens run in their input
order and later tokens overwrite the same fields. A single token matching more
than one mapping within that tier throws; multiple distinct tokens are allowed:

1. **`ruleMappings`** (mode): `m`/`match`, `t`/`tag`.
2. **`formatRuleMappings`** (format presets): `goat`/`gt`/`gtm`, `chronicles`, `edison`/`ed`, `tengu`,
   `md`, `jtp`, `jtp-2007-03`, `jm` (the JTP family plays master rule 1),
   `genesys`/`g`/`g<N>`/`genesys<N>`, `rush`, `rushpre`, `world`,
   `pre`, `ocg`, `tcgpre`, `ocgpre`, `tcgart`, `ocgart`.
3. **`priorityRuleMappings`** (modifiers, win over format tokens): `bo<N>`,
   `lp<N>`, `tm<N>`/`time<N>`, `mr<N>`/`duelrule<N>`, `ot`/`tcg`, `otto`,
   `toot`/`tt`, `ns`, `nc`, `tcgsegoc`, `goat2005`, `dr<N>`, `st<N>`, `to`/`tcgonly`/`tor`,
   `lf*`/`lflist*`, `nf`/`nolflist`, `oor`/`oo`/`ocgonly`, `or`, `tr`, `oomr`,
   `omr`, `tomr`, `tmr`.

Notes worth knowing:

- **`tcg` is an alias of `ot`** (priority tier): payload is `{ rule: 5 }` only —
  banlist and duel rule stay at the host defaults (first TCG banlist,
  duel_rule 5).
- **`tcgsegoc`** (priority tier) → `{ tcg_segoc_nonpublic: 1 }`: the duel
  uses the TCG SEGOC ruling, where Trigger Effects activating from a non-public
  location (hand, Deck, face-down) join SEGOC with the public triggers. Without
  it the core keeps the OCG ruling and offers them only after the public ones.
  `calculateDuelOptions` maps it to the fork core's `DUEL_TCG_SEGOC_NONPUBLIC`
  (`0x200`), so it needs the ocgcore fork; the stock core ignores the bit. It
  combines with any format, e.g. `tcg,tcgsegoc#room`.
- **`goat`** / **`gt`** (format tier) → `{ rule: 5, lflist: alias("goat"), duel_rule: 1,
  goat_2005: 1, time_limit: 450 }`: Goat Format (TCG, April 2005 list, card pool
  legal on 2005-08-17). The whitelist comes from evolution-assets
  (`lflist/goat.lflist.conf`); its pre-errata copies live in the shared
  pre-errata overlay, and their card scripts are provided by the deployment's
  private manifest override under `formats/goat/script`.
- **`gtm`** (format tier) → `goat` plus `mode: MATCH, best_of: 3`: the best-of-3 token the
  ranked queue uses for two human players.
- **`chronicles`** (format tier) → the `goat` preset with `lflist: alias("chronicles")`:
  the Goat whitelist with nine of its forbidden cards at one copy
  (`lflist/chronicles.lflist.conf` in evolution-assets).
- **`goat2005`** (priority tier) → `{ goat_2005: 1 }`: the duel uses the Goat
  Format (TCG, 2005) rulings from goatformat.com/basics.html that the fork core
  gates behind `DUEL_GOAT_2005` (`0x400`): ATK/DEF modifiers activatable
  during damage calculation (#10A) and a response window after the end-of-turn
  hand-size discard (#19). It is meant
  for Master Rule 1 rooms, e.g. `mr1,goat2005#room`; the stock core ignores
  the bit.
- `ocg` → `{ rule: 0, lflist: 0, time_limit: 450 }`;
  `md` → `{ rule: 5, lflist: alias("md"), duel_rule: 5, time_limit: 450 }`;
  `tcgpre` → `{ rule: 1, duel_rule: 5, time_limit: 450 }` (default TCG lflist,
  TCG-scope cards only); `ocgpre` → `{ rule: 0, duel_rule: 5, lflist: 0,
  time_limit: 450 }` (OCG-scope cards only); `pre` keeps `rule: 5` (any scope);
  `tcgart`/`ocgart` are byte-identical to `tcgpre`/`ocgpre` in ruleset, but
  kept as separate tokens on purpose — token = room identity (§4/§5), so
  merging them would silently merge two distinct pairing pools.
- `g` resolves genesys (`rule: 1`, genesys banlist, `max_deck_points`
  default 100) and **throws if the genesys banlist is not loaded**.
- `pre`, `tcgpre`, `ocgpre`, `tcgart`, `ocgart`, `rushpre` additionally enable
  the **extended card pool** (`extendedCardPoolFormats`,
  `RuleMappings.ts:707`) — an effect separate from the tier payloads.
- Banlist aliases resolve by **normalized substring inclusion**
  (`MercuryBanListMemoryRepository.findIndexByAlias`), not exact match.
- Unrecognized tokens are silently ignored (host defaults apply:
  `rule: 1`, `mode: SINGLE`, `duel_rule: 5`, first TCG banlist).
- **`speed`** is not a rule token and stays out of `RuleMappings`: it is a
  join command (§11). `SpeedDuelJoinStrategy` takes every command that carries
  it before any strategy that builds a YGOPro room, so no YGOPro room is ever
  opened from it.
- AI-pool resolution for random windbots mirrors the tier precedence
  (`src/ygopro/windbot/domain/resolveBotPool.ts`): priority TCG tokens win
  over format tokens regardless of position.

## 4. Room identity and matching

- `room.name` = the **raw, case-preserved** config segment of whichever string
  created the room. `room.password` = the raw segment after `#`.
- For **non-pairing** joins, room identity is the exact **(name, password)
  pair**: `YGOProRoomList.findByNameAndPassword`
  (`src/ygopro/room/infrastructure/YGOProRoomList.ts`) does plain `===` on
  both `room.name` and `room.password` against the joiner's `command` and
  `password`, and returns the **first** room matching both. A miss creates a
  new room under that exact pair — it never rejects the join. Two rooms
  sharing a name but differing in password are therefore always
  distinguishable and independently reachable.
- `YGOProRoomList.findByName` (name-only match) remains available for callers
  that need a name-only lookup (e.g. `MatchmakingRoomFactory`'s
  name-collision check when minting a fresh matchmaking room name); the join
  pipeline's non-pairing lookup uses `findByNameAndPassword` instead.
- Consequences:
  - **Case-sensitive identity**: `tcg` and `TCG` are two different rooms that
    resolve to the same ruleset.
  - **A bare token is both config AND room identity**: two strangers sending
    exactly `tcg` land in the same room and get seated as the two players.
    This started as an emergent side effect of `findByName`'s first-match
    lookup; §5 formalizes it into the designed pairing feature (still keyed
    on the exact command string, now state- and seat-aware).
  - `findByNameAndPassword` returns the **first** room matching the pair and
    **ignores room state** — a room stays in the list (and stays matchable)
    through `waiting → rps → choosingOrder → dueling → sideDecking` until
    `FinalizeYGOProRoom.run` removes it at match end. A joiner who supplies
    the correct password for a room mid-duel still resolves to that room
    (spectating decided downstream — see §6); a joiner who mistypes the
    password resolves to no existing room and gets a fresh, empty one of
    their own instead of a rejection.

## 5. Pairing joins

Any client can pair players by having them send the same bare token command
(e.g. `TCG`, `edison`) with no password — the server matches them into the
same room or gives each side a fresh one.

Added on top of the pipeline in §2 — `findOrCreateRoom`
(`src/ygopro/room/application/join-strategies/findOrCreateRoom.ts`) branches
into a **pairing lookup** instead of the non-pairing `findByNameAndPassword`
lookup when the join qualifies as a pairing join.

**Placement in the pipeline:** this branch lives entirely inside step 4 of §2
(`JoinStrategyRegistry.resolve(ctx) → strategy.handle(ctx)`), specifically
inside the shared `findOrCreateRoom` helper called by both `TicketJoinStrategy`
and `DefaultJoinStrategy`. It runs AFTER strategy resolution (so `AIJoinTokenStrategy`
and `WindBotJoinStrategy` are never affected) and BEFORE room admission (§6) —
it only decides WHICH room object the join is routed to, never who gets
seated once there.

**Predicate** (`isPairingJoin`,
`src/ygopro/room/application/join-strategies/isPairingJoin.ts`): a join is a
pairing join when ALL of the following hold:

- the password segment is empty (no `#` in the command, or nothing after it);
- the command is non-empty;
- every comma-separated token, trimmed and lowercased, is **recognized**:
  `isRecognizedToken(token)` (exported from `RuleMappings.ts` — true when the
  token matches at least one tier's `validate()`, per §3) **or** the literal
  token `"casual"`.

Concretely NOT pairing joins: `ai` (intercepted earlier by
`WindBotJoinStrategy` when windbot is enabled; when disabled it falls through
here and is simply unrecognized — conservative, not a special case),
`mm<...>` (the matchmaking queue's generated marker token), any arbitrary
unrecognized room name, and the blank command.

**Pairing key is the exact raw command string** — case and token order
matter. `edison,ns` and `ns,edison` are two different pairing pools and will
NOT pair with each other; `TCG` and `tcg` are likewise two different pools
(consistent with the case-sensitive room identity already described in §4).
This is a deliberate product decision: players expect to pair only with
someone who typed the exact same command.

**Lookup, inside `findOrCreateRoom`:**

- Pairing join → `YGOProRoomList.findJoinableByName(command, options)`. Every
  candidate with a matching name is scanned (not just the first), and ALL of
  the following are evaluated **per candidate, inside the same scan** — a
  candidate that fails any one of them is simply skipped, it can never
  shadow a later qualifying candidate:
  - `duelState === WAITING` and has a free seat (state- and seat-aware —
    see §4);
  - `password === ""` (`requireEmptyPassword`) — a passworded same-named
    room (e.g. `tcg#secret`) is skipped, not treated as a match-then-reject;
  - league compatibility for **guest** joiners only (`excludeRankedForGuest`):
    a joiner with no resolved ticket identity and no PIN skips any candidate
    whose league is ranked (Verified/External), because `RoomAdmission`
    hard-rejects a guest in a ranked room (JOINERROR + close, no spectator
    fallback) rather than seating or spectating it. Non-guest joiners
    (ticket or PIN) are not filtered by league — they keep the pre-existing
    behavior.
  - Found → join it.
  - Not found (no same-named room at all, or every same-named room is
    dueling/full/passworded/league-incompatible for this guest) → **create a
    new room** with the same name (`rankedOverride` per the calling
    strategy, same as any other creation).
- Non-pairing join → `findByNameAndPassword(command, password)` (first-match
  on the exact pair, state-blind), exactly as in §4 — a match joins whatever
  state that room is in (spectating included); no match **creates a new
  room** under that name and password rather than rejecting. See §8 for the
  trade-off this implies for a mistyped password.

**Never-spectate guarantee (mostly — see the seat-race caveat):** because a
pairing join either lands in a room that `findJoinableByName` just confirmed
is `WAITING` with a free seat, or creates a brand-new `WAITING` room, a
pairing join can **never** be routed into a dueling/mid-match room. The
unconditional-spectator path in `YGOProDuelingState.handleJoin` (§6) is
therefore unreachable for pairing joins — it only ever fires for non-pairing
joins (passworded rooms, or an unrecognized/arbitrary room name), where the
behavior is unchanged from before this feature.

Caveat: `hasFreeSeat()` (used by `findJoinableByName`) is an explicitly
**lock-free routing hint** — it does not hold the room's mutex. Two pairing
joiners can both observe the same last free seat as available and both get
routed to the same room; real admission (`RoomAdmission.decide`, inside
`room.mutex.runExclusive`) is the actual arbiter, and the loser of that race
degrades to **spectator** (no free seat left → `RoomAdmission` returns
`spectator`, per §6), not a rejection. This is the one gap in the
"never-spectate" guarantee: it holds for the routing decision, not for the
sub-mutex admission race on the very last seat.

## 6. Player vs spectator

Admission depends on the room state active when `JOIN` fires:

- **WAITING** (`YGOProWaitingState.handleJoin`): duplicate name → reject;
  otherwise `RoomAdmission.decide`
  (`src/shared/room/admission/domain/RoomAdmission.ts:32`):
  ranked + guest → reject; league doesn't admit → spectator;
  **no free seat → spectator**; else seated as player. A spectator can later be
  promoted via `TO_DUEL` (waiting state only).
- **RPS / ChoosingOrder / SideDecking / Dueling**: joiners are matched against
  existing players by `findReconnectingPlayer` (name, and for unranked rooms
  also remote address + original socket closed). Reconnect on match; otherwise
  **unconditionally a spectator** — mid-match joins never create players, and
  there is no "room is busy → go elsewhere" path.

## 7. What join does NOT use

- The HTTP room listings (`GET /api/getrooms`, `GET /api/rooms`) are read-only
  browse endpoints; the join pipeline never consults them.
- The HTTP matchmaking queue (`MatchmakingQueue`, `MatchmakingRoomFactory`) is
  a separate engine: it pairs players per format, creates a room with a
  generated `"<token>,mm<id>#<pass>"` string, and hands both players that exact
  string to send through the normal socket join pipeline. The only room-side
  marker is `room.isMatchmaking = true`. That generated string always carries
  an `mm<id>` token, which `isRecognizedToken` does not recognize — so
  matchmaking joins are never pairing joins (§5); they always go through the
  `findByNameAndPassword` lookup (§4/§5), resolving to their room by the exact
  generated `(name, password)` pair.

## 8. Known caveats (current behavior)

1. ~~Bare-token pairing works for the first two players, but a **third**
   sender of the same token while the duel is running silently becomes a
   spectator of two strangers.~~ **Fixed by the pairing feature (§5)** for any
   command where every token is recognized (or `casual`): a third sender gets
   a brand-new room instead of spectating, and a fourth sender pairs with the
   third's room rather than the still-dueling first one. The caveat still
   applies verbatim to commands with an unrecognized token or a password
   segment — those keep using `findByNameAndPassword` (state-blind,
   first-match on the pair) and can still land a joiner as a spectator of a
   dueling room when the pair matches.
2. Room identity is case-sensitive while rule resolution is not; clients that
   uppercase their commands partition themselves from clients that lowercase.
   The pairing feature (§5) inherits this exactly — `TCG` and `tcg` are two
   distinct pairing pools, not one.
3. `YGOProRoomList.findByName` (name-only, ignoring password) returns the
   first name match regardless of state; a caller routing through it alone
   can only ever reach the first same-named room. The join pipeline does not
   have this problem: non-pairing joins resolve by the full `(name,
   password)` pair via `findByNameAndPassword`, so a second, third, etc.
   same-named room under a different password is always independently
   reachable; pairing joins (§5) scan every same-named room via
   `findJoinableByName` and skip dueling/full/passworded ones. The caveat
   still applies to any other caller that uses plain `findByName` directly
   (e.g. `MatchmakingRoomFactory`'s name-collision check when minting a new
   matchmaking room name).
4. Because room identity for a non-pairing join is the exact `(name,
   password)` pair, there is no "wrong password" rejection on this path: a
   joiner who mistypes the password of an existing room does not get an
   error — they get a brand-new, empty room under that name and their typo'd
   password, indistinguishable in kind from any other room. This is a
   deliberate trade-off (see §4/§5): treating the full command string as the
   identity avoids `findByName`'s first-match collision with same-named
   pairing/other rooms, at the cost of silent typo-driven room creation
   instead of an explicit reject. Because there is no reject on this path, a
   mismatched password also no longer terminates the connection: the socket
   is never destroyed, and the joiner instead lands in the newly created room.
   Watch joins (§9) are the deliberate exception: they resolve by id, not by
   the (name, password) pair, so a wrong password there is an explicit reject
   rather than a fresh room.
5. The 20-char `pass` ceiling applies to the entire command string; bot names
   are boot-validated against a 13-char budget that assumes short (≤3 chars +
   comma) format tokens.

## 9. Watch joins (`w,<roomId>[#password]`)

Intentional spectating of a specific room, addressed **by id** instead of the
(name, password) pair. Handled by `WatchJoinStrategy`
(`src/ygopro/room/application/join-strategies/WatchJoinStrategy.ts`), placed
after the windbot strategies and BEFORE `TicketJoinStrategy` in the chain
(§2 — placement rationale there).

**Shape.** The command segment (before the first `#`) must be exactly two
comma-separated tokens: `w` (trimmed, case-insensitive) followed by an
all-digit room id (trimmed; inner whitespace or any non-digit disqualifies).
The password segment after the first `#` is the room password, `""` when
absent — same split as every other join (§1). `w,123`, `W, 123 ` and
`w,123#secret` are watch joins; `w`, `w,12a`, `tcg,w` and `w,123,extra` are
not — they fall through to the rest of the chain untouched, so `w,123,extra`
can still become an ordinary room name.

**Semantics.**

- The room is resolved via `YGOProRoomList.findById`. Unknown id → explicit
  reject (red `STOC_CHAT` + `JOINERROR` + graceful `close()`, the same idiom
  as `rejectReservedJoin`). A watch join **never creates a room**.
- Password gate: the supplied password must equal `room.password` exactly
  (empty matches empty). Mismatch → the same explicit reject. This
  deliberately CONTRASTS with the non-pairing name path (§4/§8 caveat 4),
  where a mistyped password silently creates a fresh room: an id names one
  concrete room, so there is nothing sensible to create — rejecting is the
  honest answer, and it costs none of the identity trade-offs the name path
  makes.
- On success the joiner enters as a SPECTATOR in ANY room state. Mid-duel
  states spectate unknown joiners (§6), and for a watch-stamped socket they
  FORCE that spectator branch: the name-based reconnect
  (`findReconnectingPlayer`) is skipped entirely, so a watcher whose nickname
  matches a seated player never takes that seat. In WAITING, the strategy
  stamps the socket server-side with
  `watchForRoomId = room.id` (ISocket, mirroring the `internalForRoomId`
  precedent) before emitting JOIN; `YGOProRoom.admissionTarget` then offers
  that socket no seat, so the unchanged admission policy (`RoomAdmission`)
  routes it to the stands. Only the seat offer is affected: ranked+guest
  rejection and league checks still apply, and the stamp is derived
  exclusively from the server-parsed command — no client-controlled field
  can set it. A watch spectator in WAITING may still self-promote through
  the existing `TO_DUEL` flow (§6), like any other spectator — except in a
  reserved room, where the promotion door additionally runs the seat-taking
  reservation check (`reservationPermitsSeat`): only a ticket-resolved
  identity in the reservation set may leave the stands, so a non-reserved
  watch spectator stays a spectator.
- Reservation interaction: the reservation gate at the top of every state's
  `handleJoin` (`reservationAdmits`) runs BEFORE watch admission. A reserved
  (matchmaking) room is spectator-only watchable: a socket whose watch stamp
  names that room is admitted to the stands (spectators see only the
  opponent view, and a watch-stamped socket can never take a seat), while
  every other third party is still rejected outright, even with the correct
  password. Seats stay reserved: seat-taking paths use
  `reservationPermitsSeat`, which ignores the watch stamp and demands a
  reserved identity.

**Room id uniqueness.** Ids are unique per flow, not across the two: an EDOPro
room and a YGOPro room may share one. No path of this server tells them apart
by id alone. `w,<id>` and the windbot return trip read `YGOProRoomList` only;
`edo,<id>` reads the EDOPro `RoomList` only; a disconnect finds its room by
socket id and a reconnection by its token and the kind of client that holds
it (`ygoproReconnectRoute`); a Speed Duel room is found by name (§11). The one
lookup over both lists is the EDOPro-protocol `JoinHandler`, which prefers the
EDOPro room.

`findById` is first-match, so id-addressed paths
(watch joins, the windbot `AIJOIN` return trip) require live ids to be
unique. Every ygopro room creation site (`findOrCreateRoom`,
`WindBotJoinStrategy`, `createMatchmakingRoom`) therefore draws its id from
`generateUnusedRoomId`
(`src/ygopro/room/application/generateUnusedRoomId.ts`), which retries
`generateUniqueId` until the id is unused by any live room in
`YGOProRoomList` and throws after a bounded number of attempts. EDOPro
`CREATE_GAME` uses its own `generateUnusedRoomId`
(`src/edopro/room/application/generateUnusedRoomId.ts`), which checks the
EDOPro `RoomList` the same way.

`w` is a join command, not a rule token: it is deliberately absent from
`RuleMappings`/`isRecognizedToken`, so a bare `w` can never become a pairing
pool (§5).

## 10. EDOPro room joins (`edo,<roomId>[#password]`)

Lets a client on the YGOPro server play in a room an EDOPro client hosts.
Handled by `EdoproRoomJoinStrategy`
(`src/ygopro/room/application/join-strategies/EdoproRoomJoinStrategy.ts`),
which only parses the command and answers rejections; the entry itself is
`EdoproRoomEntry` (`src/edopro/room/application/`), reached through the shared
`ForeignRoomEntry` port so the two flows still do not import each other.

**Shape.** Same rules as a watch join: exactly two comma-separated tokens,
`edo` (trimmed, case-insensitive) and an all-digit room id. The segment after
the first `#` is the room password.

**Outcomes.**

| Entry result | What the joiner gets |
|---|---|
| `joined` | The room's `STOC_JOIN_GAME`, re-encoded for a YGOPro client, then the room's duel flags (below). The room now owns the socket. |
| `not-found`, `wrong-password` | Red chat with the reason, `JOINERROR`, close. |
| `login-required` | The room is ranked and the socket carries no verified account (`resolvedUserId`). |
| `unsupported` | The room is not one a YGOPro client can present: it is neither 1v1 nor 2v2, its duel flags are neither one of the five Master Rules nor a Speed Duel (Rush or a custom mix), or it has an extra rule. See `Room.seatsYgoproClients`. |

**Duel flags (`0xed`).** A YGOPro host info has no field for EDOPro's duel
flags, so every `STOC_JOIN_GAME` the bridge re-encodes, the one a token
rejoin sends again included, is followed by
`[2b size LE][0xed][low u32 LE][high u32 LE]` (`DuelFlagsClientMessage`).
The client reads `DUEL_RELAY` from it: in a relay duel each team starts with
its first duelist and changes duelist only when the core sends
`MSG_TAG_SWAP`, while in a tag duel the team that plays second starts with
its second.

**Tag and relay.** A 2v2 room is listed with `mode: 2` (tag), like a YGOPro
tag room. The core drives the rotation; the bridge translates its
`MSG_TAG_SWAP`. A 3v3 room or one with uneven teams stays out: a YGOPro lobby
has two seats per team.

**Ranked rooms.** A ranked EDOPro room is hosted with a PIN login. A socket
that arrived with a handshake ticket is accepted as that account without a
password (`AuthenticatePlayer` → `UserAuth.runForVerifiedUser`).

**Decks.** The entry marks the socket `bridgedFromYgopro`, and the waiting
state builds its deck with `fromForeignCardPool`, because that client builds
against the YGOPro card pool:

- a code the EDOPro pool lacks is played as the original the YGOPro pool says
  it copies (`ForeignPrintings`, implemented by `YGOProForeignPrintings` and
  wired in `src/bootstrap/foreignPrintings.ts`). That covers alternate
  artworks and this project's own pre-errata copies;
- with no original either, it is an `UnknownCardError` naming the code,
  instead of a card silently left out;
- on a whitelist, a card the list does not name is swapped for the printing
  the list does name (a pre-errata copy listed in place of the original).

**Which clients.** Only a client named in `EDOPRO_BRIDGE_CLIENTS` (comma
separated, default `evoduel`) is let in, by the name it declares on the
WebSocket handshake (`?client=`). The server translates the wire for any
client, but the room plays EDOPro's cards and rulings, and a client has to be
built to tell its player so. Any other client gets a red chat line and
`JOINERROR`, before the room is even looked up.

**Listing.** `/api/rooms` lists the EDOPro rooms such a client can sit in
(the same rooms the join accepts, while waiting and with a free seat, a Speed
Duel room the server opened among them, §11) with `engine: "edopro"` and
`command: "edo,<id>"`, but only to a caller that asks for them with
`?engines=ygopro,edopro`. Without the parameter the list holds YGOPro rooms
alone, as it always did, so other clients of that endpoint see no change.

**Speed Duels.** The EDOPro core keeps the outer columns of a three-column
field out of play without announcing them, because an EDOPro client reads that
from the duel flags. The bridge sends the client a `MSG_FIELD_DISABLED`
(`0x11711171`: the outer Monster and Spell & Trap Zones and both Extra Monster
Zones of each player) right after `MSG_START`. A Skill is announced through
`MSG_HINT` types 200 (Skill code), 201 (cover), 202 (flip) and 203 (removal).
EDOPro tells a flip to the Skill's face from a flip back to its cover in the
high half of the hint, which the 32-bit YGOPro hint cannot carry: the bridge
keeps type 202 for the first and sends the second as type 204, a hint only
this bridge emits.

**Reconnection.** A player who drops comes back with its reconnection token
through the YGOPro server, like any of its clients. `YGOProConnectionHandler`
recognizes the token of a bridged player, finds its EDOPro room and hands the
room a bridged socket again; the room does not resend its settings, so the
bridge is given the Master Rule (`ExpressReconnectHandler`'s `socketFor`).

**Not covered.** Watching an EDOPro duel from the YGOPro server.

## 11. Speed Duel rooms (`speed`)

A client on the YGOPro server asks for a Speed Duel room with the `speed`
token: `speed`, `speed,casual`, `m,speed,casual#secret`. The room is an
EDOPro room, because that core is the one that plays Skill Cards and the
three-column field, but no EDOPro client hosts it: the server opens it.
Handled by `SpeedDuelJoinStrategy`
(`src/ygopro/room/application/join-strategies/SpeedDuelJoinStrategy.ts`),
which parses the command and answers rejections; the room is found or opened
by `EdoproSpeedDuelRooms` (`src/edopro/room/application/`), reached through
the shared `ForeignSpeedDuelRooms` port, and entered through `EdoproRoomEntry`
on a bridged socket, exactly as an `edo,<id>` join (§10).

**Shape.** Any command whose comma-separated tokens, trimmed and lowercased,
include `speed`. `m` or `match` asks for a best of 3; otherwise the room is a
single duel. Every other token is ignored (`lp`, `st`, `dr`, `tm`, `mr`, `t`,
`bo<N>`, `nc`, `ns`, `ai`, `casual`, …): a Speed Duel room is always a Speed
Duel, 1v1, never ranked and with no AI opponent.

**Identity.** As for any room of this flow (§4), the room's name is the
command segment exactly as sent and its password the segment after `#`. Two
players sending the same command and password meet. `speed` and `Speed`, or
`m,speed` and `speed,m`, are different rooms with the same settings.

**Find or open.** The joiner is seated in a room the server opened under that
name and password that is still waiting and has a free seat. A room that is
full or already duelling is not a candidate, and neither is a room an EDOPro
client hosts, whatever its name: a new room is opened instead. So a third
player sending the command of a full room gets a room of its own, and a
fourth meets the third there, as in a pairing join (§5).

**Settings** (`SpeedDuelRoomPreset.ts`, what EDOPro's host form sets for
"Speed Duel"):

| Setting | Value |
|---|---|
| Duel flags | `DUEL_MODE_SPEED` (`0x628000`), high word 0; forbidden types 0; extra rules 0 |
| Teams | 1v1; best of 1, or 3 with `m` |
| LP, starting hand, draw | 4000, 4, 1 |
| Time limit | 450 seconds |
| Deck sizes | Main 20-30, Extra 0-6, Side 0-6 |
| Allowed cards | scope "Anything Goes" (4): Skill Cards carry a scope the OCG and TCG checks refuse, so the whitelist is the only filter |
| Ban list | the loaded EDOPro list whose name says "Speed Duel" (`2025.07 Speed Duel`), the most recent one |
| Deck check, shuffle | checked, shuffled |
| Ranked | never |

**Outcomes.**

| Case | What the joiner gets |
|---|---|
| Seated | The room's `STOC_JOIN_GAME`, re-encoded for a YGOPro client, then the lobby frames. The first player in is the host and also receives the room creation notice. |
| Client not in `EDOPRO_BRIDGE_CLIENTS` | Red chat, `JOINERROR`, close, before any room is looked up or opened (same gate as §10). |
| EDOPro flow not wired, or no Speed Duel ban list loaded | Red chat "Speed Duel rooms are not available on this server.", `JOINERROR`, close. No room of either flow is opened. |
| Lost the last seat to another joiner | The free seat is a lock-free hint, so two joiners can be sent after the same one. The room's waiting state turns the loser away (red chat "This room just filled up. Try again.", `JOINERROR`, close): a client of this server cannot watch an EDOPro duel, so it is never left in the stands. |

**The ban list hash.** The room announces the EDOPro hash of its list. The
YGOPro runtime pool does not load the Speed Duel list, so no YGOPro list
carries that name; the bridge then announces the hash a YGOPro-style client
computes for the same file: every `code limit` row folded in, XOR
`0x0f0f0f0f` (`ownBanListHash`, which reuses
`YGOProBanList.recomputeWhitelistHash` over the rows of the EDOPro list). For
a whitelist that is the EDOPro hash XOR `0x0f0f0f0f`.

**When the host leaves.** A room an EDOPro client hosts ends with its host.
A room the server opened (`Room.createdByServer`) stays while another player
is seated: the host is removed like any other player and its slot is
announced free (`EdoproDisconnectPolicy`). The player who stays then becomes
the host (`Room.passHostOn`, the lowest position if there were several) and
is sent a `STOC_TYPE_CHANGE` with the host bit, which is what shows its
client the Start button. A player who enters later is not a host. The room
is deleted when its last player leaves.

**Listing and ids.** The room is in the EDOPro `RoomList`, so `/api/rooms`
lists it like any other EDOPro room a bridged client can sit in
(`command: "edo,<id>"`, joinable that way too), and `/api/getrooms` shows it
to EDOPro clients, who can join it with their own protocol.

**Not covered.** Spectating, replays, AI opponents, ranked play and
matchmaking.

## 12. Challenge rooms (`ch#<code>`)

An accepted direct challenge from the online list ([presence](./presence.md#challenges)) sends both players `ch#<code>`, where `<code>` is 16 base36 characters. The room itself is too long for the 20-character join field (`jtp-2007-03,casual#<password>`), so the server stores it in the challenge room book (`src/shared/challenge/application/ChallengeRoomBook.ts`) and the code stands for it.

`ChallengeJoinStrategy` (`src/ygopro/room/application/join-strategies/ChallengeJoinStrategy.ts`) heads the chain:

- An unknown or expired code (2 minutes after the accept) is refused: `JOINERROR` + close. So is every code when no book is wired.
- A ranked room admits only its two accounts: the socket's `resolvedUserId` (WS ticket) must be one of them.
- Otherwise the context's `command`, `password` and `rawPass` become the stored room's (`goat`, `toot,casual`, `speed,casual`, …, and its internal password) and the join goes to the first strategy of the rest of the chain that matches the rewritten context: `SpeedDuelJoinStrategy` for `speed`, `TicketJoinStrategy` for a ticketed socket (a ranked room is a Verified one; the `casual` token keeps a casual room casual), `DefaultJoinStrategy` otherwise. The first player opens the room through `findOrCreateRoom`'s non-pairing path and the second finds it by name and password.

Rooms are best of one, or best of three when the challenge asked for it (the `m` token: `goat,m`, `toot,m,casual`). The code is not consumed on use, so a player can rejoin while it lives.

## 13. Room codes (`~<6 base62 characters>`)

A room code packs the room options of a command into one token, so a client can send options that do not fit the 20-character join field as plain tokens (`m,toot,tcgsegoc,casual#ab12` is 27 characters; `~2VO557#ab12` is 12). `YGOProJoinHandler` expands every code of the command segment into the plain tokens it stands for (`expandRoomCodesInPass`, `src/ygopro/room/domain/roomCode.ts`) **before** it splits the pass and before any strategy runs. The strategies, the rule parser and room identity (§4) see only plain tokens: a room made from a code is the same room as one made from its tokens. The code is case sensitive, so the expansion runs before anything lowercases the command. The password segment is kept as sent.

A code sits anywhere among other tokens (`~2VO557,mmabc12`, `lf2026.7,~2Z94E8`) and is replaced in place. A token that is not a valid code (wrong length, a character outside base62, an unknown version, a field value outside the schema) stays as it is, so the rule parser ignores it like any unknown token.

### Schema, version 0

35 bits, most significant first, written in base62 (`0-9a-zA-Z`) and left-padded to 6 characters.

| Field | Bits | Value | Token |
|---|---|---|---|
| Version | 2 | 0 | none |
| Mode | 2 | 0 single, 1 match, 2 tag | `m`, `t` |
| Best of | 2 | index in 1, 3, 5, 7 | `bo<n>` when not the mode's default (match 3, otherwise 1) |
| Format | 5 | index in the format table | the format token |
| Start LP | 7 | LP / 500 | `lp<n>` when not 8000 |
| Time | 3 | 0 default, 1 none, 2 1 min, 3 3 min, 4 5 min, 5 15 min | `tm<n>` when not the default |
| Master Rule | 3 | 0 the format's own, 1-5 | `mr<n>` when not 0 |
| Start hand | 3 | hand - 1 (1-8) | `st<n>` when not 5 |
| Draw count | 3 | draw - 1 (1-8) | `dr<n>` when not 1 |
| Flags | 5 | casual, prerelease, nc, ns, tcgsegoc (casual is the high bit) | `casual`; `pre`/`ocgpre` in place of `toot`/`oo`; `nc`; `ns`; `tcgsegoc` |

Format table: 0 `toot`, 1 `oo`, 2 `genesys`, 3 `edison`, 4 `goat`, 5 `jtp`, 6 `jtp-2007-03`, 7 `rush`. **The table is append-only**: a number is never reordered or reused, or a code made earlier opens another format. A new format takes the next free number; a schema change takes the next version.

The tokens come out in this order: mode, `bo`, `lp`, `tm`, `mr`, `st`, `dr`, format, `nc`, `ns`, `tcgsegoc`, `casual`. There is no ban list field: the format token implies the list, as in a plain command, and an `lf…` token next to the code still applies.

Fixtures, shared with the client's encoder tests (`roomCode.test.ts`):

| Code | Tokens |
|---|---|
| `~2Z94E8` | `m,lp4000,tm3,edison,casual` |
| `~2VO557` | `m,toot,tcgsegoc,casual` |
| `~008NPV` | `toot,nc,ns,tcgsegoc,casual` |
| `~008NU5` | `st6,pre,tcgsegoc,casual` |
| `~4LlHUc` | `t,tm0,mr1,goat,casual` |

## Public lobby invitations

`j,<inviteId>` joins one existing public waiting lobby as a player. `inviteId` is
the case-sensitive, 16-character base64url identity of that room instance, not
the reusable four-digit room number and not an authentication credential. The
complete command uses 18 of the JOIN pass field's 20 UTF-16 units. The `j` prefix
is reserved: malformed or expired invitations reject and never create a room.

`GET /api/rooms` publishes `inviteId` only while a public, unreserved room has a
free player seat. Private, matchmaking, reserved, full, and started rooms do not
accept invitations. A join racing the last seat or start is rejected under the
existing admission mutex; it cannot silently become a spectator. Existing
ticket/PIN authentication and league admission still apply. Private passwords,
game tickets, reconnect tokens, decks, and player identities are never part of
an invitation. Private rooms retain their explicit existing password join path.

Upgraded WebSocket clients request `X-Evolution-Lobby: 1` in the handshake. After
JOIN_GAME and TYPE_CHANGE, eligible seated clients receive the negotiated STOC
extension `[size:u16 LE=18][opcode:u8=0xf2][version:u8=1][inviteId:16 ASCII bytes]`.
Older clients receive no new frame. Clients scope the metadata to the admitted
connection generation and retire it on disconnect, spectating, and DUEL_START.
Room occupancy and duel state remain the normal authoritative lobby packets.
Clients must resolve an invitation against the public room list before issuing
`j,` so connecting to an older server cannot treat that command as a room name.

### Invitation deployment compatibility

Older clients receive no new metadata frame unless they opt in. Updated clients
must reject missing invitation keys on older servers before sending `j,`.
Public waiting rooms with free seats support invitations; private, reserved,
full and started rooms retain their existing admission paths.

Deploy the updated EDOpro-server-ts service and a client that negotiates and
consumes the invitation metadata. No evolution-api migration, resource bundle
update or banlist-index API change is required for invitations.
