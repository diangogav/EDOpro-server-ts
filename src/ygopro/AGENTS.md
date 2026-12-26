# YGOPro Match Flow

srvpro2-compatible server for YGOPro clients (Koishi, YGO Mobile, YGOPro). **srvpro2** is the source of truth for protocol behavior; do not copy Multirole patterns from `src/edopro/`. See the comparison table in [`docs/multi-client.md`](../../docs/multi-client.md).

## Flow

1. **Connect**: `YGOProServer` (TCP, `config.servers.mercury.port` — "Mercury" is this TCP server, not WebSocket) / `WSYGOProServer` (WS, gated by `HandshakeTicketAuthenticator`) → `src/socket-server/YGOProConnectionHandler.ts`. Frames wait on the `ready` (auth) promise, then go to the shared `src/shared/messages/MessageEmitter.ts`; matchmaking opcodes go through `matchmakingConnectionFactory`.
2. **Create room — inside JOIN**: `YGOProGameCreatorHandler` is a no-op. `room/application/YGOProJoinHandler.ts` decodes `YGOProCtosJoinGame`, splits `pass` into `command#password`, and resolves a join strategy (`room/application/join-strategies/composeJoinStrategies.ts`, in order): `Challenge` (`ch#<code>`, rewrites the join to a challenge room issued by presence) → `SpeedDuel` (`speed` token, opens no room of this flow) → `AIJoinToken` (`AIJOIN#`) → `WindBot` (`ai`) → `Invite` (`j,`) → `Watch` (`w,<id>`) → `Ticket` (authenticated socket, forces ranked) → `Default` (`findOrCreateRoom`).
3. **Room options**: `YGOProRoom.create` (`room/domain/YGOProRoom.ts`) parses comma-separated format tokens through `RuleMappings.ts` (`ruleMappings` → `formatRuleMappings` → `priorityRuleMappings`), resolves `cardPool` (`standard`/`extended`/`rush`) via `formatCardPools`, and decides ranked/casual with `RoomLeague.determine`. Matchmaking (`matchmaking/application/MatchmakingRoomFactory.ts`) reuses `YGOProRoom.create`.
4. **Room states**: `YGOProRoom` (extends shared `YgoRoom`) swaps `room/domain/states/YGOPro*State.ts` — Waiting → RockPaperScissor → ChoosingOrder → Dueling → SideDecking → RPS/ChoosingOrder. Admission goes through `room/admission/application/AdmitToRoom.ts`.
5. **Deck validation**: `deck/domain/YGOProDeckValidator.ts` = shared validators + ygopro-only `CardAvailabilityValidationHandler` (srvpro2 bitwise scope check). Runs in waiting and side-decking only when `shouldValidateDeck()` is true.
   - `hostInfo.rule` is a `YGOProRule` (`room/domain/host-info/YGOProRule.ts`): 0 OCG, 1 TCG, 2 SC, 3 Custom, 4 No unique (needs OCG **and** TCG), 5 All. It is **not** the shared EDOPro `Rule` (2 OCG/TCG, 3 Prerelease, 4 Any). A card passes when `(ot & availFlag) === availFlag`; custom cards (`ot & 0x4`) always pass. `DeckRules.rule` holds the EDOPro equivalent (`toEdoproRule`), which is also what `/api/getrooms` lists.
6. **Duel engine**: `YGOProDuelingState` builds `OCGCore` (`ocgcore-worker/ocgcore.ts`), a **WASM ocgcore in a worker thread** (`yuzuthread` + `koishipro-core.js`), fed with the room's pool scripts and card reader.
   - Messages are typed `YGOProMsg*` objects from `ygopro-msg-encode`, passed through `GameMessageMiddleware`.
   - **Per-player filtering is done in TypeScript**: `OCGCore.deliverToTargets` sends `playerView(side)` / `teammateView()` / `observerView()`.
   - Client → engine: `Commands.RESPONSE` → `ocgCore.setResponse` → `advance`.
7. **Game over**: a `YGOProMsgWin` middleware hook → `determineNextPhase` → `MatchLifecycleHooks.runEnding` → `finalizeWithReplays` (YRP + EVRP built in TS) → `GameOverDomainEvent` → room removed; otherwise `transitionToSideDecking`. Abandon: `EndMatchByAbandon` publishes `GameOverDomainEvent` (`AbandonBetweenDuels` reaches it after the grace window); `FinalizeYGOProRoom` only closes the room and publishes nothing.
8. **Spectators/reconnect/disconnect**: spectators join with `w,` or by joining a dueling room; `EXPRESS_RECONNECT` + `sendReconnectTimeLimitAndResponseState`; disconnects reach `room/application/YGOProDisconnectPolicy.ts` (windbot and matchmaking teardown) through the shared `DisconnectHandler`, after `MatchmakingDisconnectListener` dequeues the socket.

## Resources

- `ygopro/YGOProResourceLoader.ts` (singleton) builds one card reader and script path list per pool from `resources.manifest.json`; `card/infrastructure/CardYGOProRepository.ts` reads cards for a given `cardPool`. The `rush` pool replaces standard instead of extending it.
- Extended pools search extensions before standard (`extendedSearchOrder` in `PoolSelection.ts`), so prerelease rows and script fixes win, like srvpro2's `expansions/`.
- Banlists: `YGOProBanListLoader` → `YGOProBanListMemoryRepository`, looked up by **lflist index**. Rooms also resolve the EDOPro banlist hash by name, so EDOPro banlists must load first.
- TCG rooms (`toot`, `to`, `tr`, `tomr`, `tmr`, the default room and matchmaking) use `getNewestTCGIndex()`: the most recent dated `YYYY.MM TCG` list. A newer TCG list the YGOPro database has not shipped yet is bridged from evolution-assets as `formats/tcg`, appended last to `runtime.ygopro.standard` so no other list moves; remove it once the database ships the list.
- Format sources live in `resources/ygopro/alternatives/<format>/` (`cards.cdb`, `lflist.conf`, `script/`), assembled into the gitignored `resources/current/`.

## Replay decision traces

`replay-traces/` turns an archived `.yrp` into one decision log per seat, in the line format WindBot writes with `DecisionLogDir`, so the bot lab (`evolution-bot-lab`) reads human and bot choices with the same tools. `KoishiReplayEngine` boots the duel like `OcgcoreWorker.init` (pool scripts, card reader, base and extra scripts) and steps it with the recorded answers; `traceDecisions` writes the lines and refuses a game whose replay no longer matches the scripts (`retry`, `responses-left`, `winner-mismatch`). Run it with `node dist/src/scripts/replay-decisions.js --pool <pool> [--winner <duel player>] --out <dir> <file.yrp>` after `pnpm build` (`node src/scripts/replay-decisions.js` inside the server image, where `dist/` is the app root). Tag duels are not supported.

## SOPs

### Adding a room format

1. Add it to `formatRuleMappings` in `room/domain/RuleMappings.ts` (`rule`, `duel_rule`, `lflist`, `time_limit`).
2. If it needs prerelease/art/rush cards, map it in `formatCardPools`.
3. Add its resources under `resources/ygopro/alternatives/<format>/` and register them in `resources.manifest.json`.
4. Add tests in `room/domain/YGOProRoom.test.ts`.

### Adding a message handler

1. Find the command code in `src/shared/messages/Commands.ts` (shared with EDOPro — never change existing values).
2. Handle it in the relevant `YGOPro*State`.
3. Compare behavior with the srvpro2 source.

### EDOPro rooms from this flow

`room/application/join-strategies/EdoproRoomJoinStrategy.ts` seats a client of this flow in an EDOPro room (`edo,<roomId>`, [join commands §10](../../docs/join-commands.md)). `edopro-bridge/` translates the wire for it: `BridgedSocket.ts` wraps the socket, `EdoproWireTranslator.ts` holds the per-socket state, and the `ignis-*-decoders.ts` modules (core, battle, prompts, events), registered in `translateIgnisGameMsg.ts`, turn Project Ignis core messages into `ygopro-msg-encode` objects. `edopro-bridge/live/` is a harness against a running server (see the header of `edoproRoom.live.test.ts`).

`room/application/join-strategies/SpeedDuelJoinStrategy.ts` does the same for a command with the `speed` token ([join commands §11](../../docs/join-commands.md)), except that the EDOPro flow opens the room: a Speed Duel is never a room of this flow, and `speed` is deliberately not in `RuleMappings`. The strategy heads the chain and is always in it, so the command is refused, not turned into a default room, when the EDOPro flow is not wired. `edopro-bridge/ownBanListHash.ts` gives the lobby the hash its client computes for that room's ban list, which this flow does not load.

