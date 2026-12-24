---
name: "duel_replay_archive"
description: "Store the replays of finished duels in an R2 bucket with one database row per match, so bots can later be trained and measured on real games"
created_at: "2026-12-24T15:30:00Z"

created_by:
  tool: "Claude Code"
  model:
    name: "Claude Opus"
    version: "5.5"
    reasoning_effort: "low"

implemented_by:
  tool: "Claude Code"
  model:
    name: "Claude Opus"
    version: "5.5"
    reasoning_effort: "low"

last_implementation_at: "2026-12-24T16:00:00Z"
has_completed_all_phases: "false"
---

# Duel replay archive

## 🎯 Goal

Every finished match on the YGOPro engine (ranked, matchmaking, casual rooms) leaves its replays in an R2 bucket, with one database row per match that says who played, which format, who won and where the files are. The archive is the data source for training and testing bots; today the server builds the replays, sends them to the players and throws them away.

## 👀 Context

- Decisions already taken:
  - Storage is Cloudflare R2, in a new bucket `evolution-replays`, apart from `evolution` (cosmetics) and `evolution-card-art`. The owner creates the bucket and a token that can only write to it.
  - Estimated volume: the `.yrp` and `.evrp` files of a match weigh about 15 KB together, so about 13 MB per day and 400 MB per month. The free plan (10 GB) has about 4 GB left, which lasts about 10 months; after that the cost is about US$0.015 per GB per month. A lifecycle rule can delete objects older than 12 months.
  - Saving is behind a switch and off by default. A failed upload never delays or breaks the end of the match: it is logged and dropped.
- Why both formats:
  - `.yrp` (`DuelRecord.toYrp`, [`DuelRecord.ts`](../../../src/ygopro/room/domain/DuelRecord.ts)) holds the seed, the decks and every player response. Re-running it on the core gives every decision point, but only with the same card scripts: [`resources.manifest.json`](../../../resources.manifest.json) follows script branches (`master`/`main`), so an old `.yrp` can go out of sync after a script update.
  - `.evrp` ([`EvrpSerializer.ts`](../../../src/ygopro/room/domain/replay/EvrpSerializer.ts), `DuelRecord.toEvrpFrames`) holds every game message, private hints included, and needs no re-run. It has no decks and no responses.
  - Together they keep a match usable after scripts change: the messages say what each player saw, the responses say what they chose.
- Where the replays are built: `finalizeWithReplays()` in [`YGOProDuelingState.ts`](../../../src/ygopro/room/domain/states/YGOProDuelingState.ts) (`sendAllReplays`, `sendAllEvrp`), at the end of the match, after `matchLifecycle.runEnding`. Records live in `room.duelRecords` (one per game).
- The EDOpro engine (`src/edopro/replay/Replay.ts`, YRPX) is left out: matchmaking and ranked run on the YGOPro engine. It can be added later through the same port.
- The server has no S3 client today (`package.json`). R2 speaks the S3 API.
- Entities and migrations live in the `src/evolution-types` submodule, shared with `evolution-api`. See [`CLAUDE.md`](../../../CLAUDE.md) and the workspace rule on submodule parity.
- The prod server redeploys from `main` at 03:00 VET, and migrations are run by hand. The migration must run in prod before the server change reaches `main`.
- Read first: [`CLAUDE.md`](../../../CLAUDE.md), [`src/ygopro/AGENTS.md`](../../../src/ygopro/AGENTS.md).

## 🧩 Decisions (owner, 2026-12-24)

- Save every YGOPro match; `REPLAY_ARCHIVE_FORMATS` narrows it by ban list when needed.
- Keep duels with a WindBot seat, flagged with `has_bot`: they show where the bots lose, so they are the most valuable for training.
- Seats carry account ids, never names, and object keys carry only the match id.

## 🛠️ Phases

### Phase 1 — Table `match_replays` (evolution-types)

- [x] Entity `MatchReplayEntity` and migration `AddMatchReplays1790200000000` (evolution-types PR #30, branch `feat/match-replays`):
  - `id` (uuid), unique `match_id`, `room_id`, `created_at`;
  - `ban_list_name`, `ranked`, `best_of`, `has_bot`;
  - `players` (jsonb: account id or null, team, position, isBot, winner);
  - `games` (jsonb per game: win position, win reason, start and end time);
  - `yrp_keys` (text[], one per game), `evrp_key`, `total_bytes`, `server_version`;
  - indexes on `created_at` and `ban_list_name`.
  - Checked on a throwaway local database: no entity/table diff, a row round-trips, `down` drops the table.
  - Script commits were left out: the clone script does not record them.
- [ ] Merge evolution-types #30; bump the submodule in `EDOpro-server-ts` and `evolution-api` (parity).

### Phase 2 — Replay archive plugin (server)

Built as the plugin `src/plugins/replay-archive` (new subscribers must be plugins), branch `feat/replay-archive`.

- [x] `GameOverData.replay?: MatchReplayCapture` (`src/shared/room/domain/match/domain/MatchReplayCapture.ts`): each game's `.yrp` bytes and result, the gzipped `.evrp`, and the seats (account id, team, position, `isBot` from `YGOProClient.isInternal`). Set only by `YGOProDuelingState`, from the same files it sends to the players.
- [x] Ports `ReplayObjectStore` and `ArchivedMatchRepository`; `ReplayArchiver` uploads to `replays/<yyyy>/<mm>/<dd>/<matchId>/game-<n>.yrp` and `match.evrp`, then writes the row. Errors are logged (`Replay archive failed`) and swallowed; success logs `Replay archived` with bytes and duration.
- [x] `R2ReplayObjectStore` with `aws4fetch` (signed S3 PUT, no SDK).
- [x] Config `replayArchive` (`REPLAY_ARCHIVE_ENABLED`, `REPLAY_ARCHIVE_FORMATS`, `R2_REPLAYS_*`) in `.env.example`. The plugin loads only with the switch on, ranking on (Postgres connection) and every bucket setting present.
- [x] Tests: archiver (keys, row, order, missing yrp, format filter, failure), plugin gate, R2 adapter, state capture and event attachment. Full suite green.

### Phase 3 — Hook at the end of the match (server)

- [x] Folded into phase 2: `finalizeWithReplays()` keeps what it sent and `dispatchGameOverDomainEvent()` attaches it. Abandoned matches (`EndMatchByAbandon`) carry no replay.
- [ ] Bump the submodule in `evolution-api` to the same commit (parity).

### Phase 4 — Release (owner)

- [ ] Create the bucket `evolution-replays` and a write-only token for it in Cloudflare.
- [ ] Run the migration in prod.
- [ ] Set the env vars on the server with `REPLAY_ARCHIVE_ENABLED=false`, merge, wait for the 03:00 redeploy.
- [ ] Turn the switch on; after one day check the Loki lines, the row count and the bucket size.
- [ ] Optional: lifecycle rule in R2 to delete objects older than 12 months.

## ➡️ After this plan

The training side is a separate plan in `evolution-bot-lab`: a replay reader that turns each archived match into decision traces (what the player saw, the legal options, what they chose) and uses them to tune WindBot executors and the generic Goat executor, measured with the bot-lab leagues.
