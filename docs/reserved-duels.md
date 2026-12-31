# Reserved duels

A reserved duel is a room the server builds from a reservation written ahead of time, instead of from a client's join string. The reservation fixes the seats, the decks and the room's behaviour; the server claims it, plays it and records the outcome under the reservation id. The server never calls whoever issued the reservation and knows nothing about why it exists.

## Quick path

1. An issuer writes `duel:reservation:<id>` to Redis (TTL 10 min, `<id>` = 16 base62 chars).
2. Each human joins over WebSocket with a game ticket and the password `rv#<id>`.
3. The first participant claims it (`claim` Lua script, `RedisReservationStore`); the server writes the `reserved_duels` row and one `reserved_duel_participants` row per seat, opens the room and requests any WindBot seat.
4. Later participants are sent to the live room; their seat is marked joined once (`joined_at IS NULL`).
5. The duel starts by itself when both seats are taken and ready.
6. The outcome lands in `reserved_duels` exactly once; the reservation key is deleted when the room closes.

## The reservation (Redis)

```json
{
  "v": 1,
  "reservationId": "<id>",
  "format": "edison",
  "mode": "single",
  "participants": [
    { "seat": 0, "kind": "user", "userId": "<uuid>",
      "requiredDeck": { "main": [12345678], "extra": [87654321], "side": [] } },
    { "seat": 1, "kind": "windbot", "botName": "Haunted" }
  ],
  "options": { "spectators": false, "listed": false, "reconnect": false,
               "deckLock": "exact", "lobbyTimeoutSeconds": 120 },
  "claim": null
}
```

| Field | Meaning |
|---|---|
| `format` | A `formatRuleMappings` token (`room/domain/RuleMappings.ts`). Nothing else reaches the rule parser. |
| `mode` | `single`: one duel, a draw ends it. `match`: best of 3 with side decking. |
| `participants` | Exactly two seats, 0 and 1 (seat = team). At least one `user`, or two `windbot` seats with different names in a `single` duel (see [Bot-only duels](#bot-only-duels)). A `windbot` seat is requested by name, and the bot takes the seat its join token names. Seats are fixed: `TO_DUEL` / `TO_OBSERVER` are ignored in a reserved room. |
| `requiredDeck` | Optional per user seat. Checked after the banlist, in waiting and side decking. |
| `options.deckLock` | `exact`: each section must hold the required cards and a ready deck cannot change. `registered`: main + extra + side together must hold them (siding allowed). |
| `options.reconnect` | `false`: a human leaving ends the room. `true`: normal reconnect window and abandon grace. |
| `options.spectators` | Watch joins (`w,<roomId>`) admitted or refused. |
| `options.listed` | `false`: the room stays out of `/api/rooms`, `/api/getrooms` and the `GET-ROOMS` snapshot. Live `ADD-ROOM`, `UPDATE-ROOM` and `REMOVE-ROOM` broadcasts cover every reserved duel, listed or not. A reserved room always reports `canPlay: false`. |
| `options.lobbyTimeoutSeconds` | The first duel must start within it, or the room ends as `no_show`. |
| `options.lobby` | Optional. `close_when_empty` (default): the rows above. `open_until_deadline`: before the first duel, nobody leaving ends the room, a seat may come back in, and the room is decided at its deadline (see [Open lobbies](#open-lobbies)). Read only for two human seats; an unknown value makes the reservation unreadable. |
| `options.lobbyDeadlineAt` | Optional ISO instant, read only with `open_until_deadline`: when the lobby is decided. Unset: `lobbyTimeoutSeconds` after the room opens. The server waits at least 1 s and at most 1 h for it. |
| `options.turnTimeSeconds` | Optional. Seconds each player has per turn (integer, 60–998), emitted as the `tm` token. Unset: the room's default (450 s). The limit is per turn, not per duel: a reservation cannot cap a duel's total length. |

### Claim (atomic, `CLAIM_RESERVATION_SCRIPT`)

| Result | When | Effect |
|---|---|---|
| `missing` | no key, or unreadable | JOINERROR |
| `not_participant` | the ticket user holds no `user` seat | JOINERROR; key untouched |
| `claimed` | `claim` was null | `claim = { instanceId, at }`, TTL raised to 6 h; room opened |
| `already_claimed_here` | claimed by this instance | sent to the live room; JOINERROR when it is gone |
| `claimed_elsewhere` | claimed by another instance | JOINERROR |

A bot-only reservation is claimed by the server itself (`SERVER_CLAIM_RESERVATION_SCRIPT`, `claimForServer`): same results, except that `not_participant` means the reservation has a user seat, whose room opens when that user arrives.

The instance id is `SERVER_INSTANCE_ID`; keep it stable and unique per deployment slot. It is required in production (`NODE_ENV=production`) when reserved duels are on: the server refuses to boot without it. Elsewhere it falls back to `default`.

## The records (Postgres, server-owned)

Created by the evolution-types migration `CreateReservedDuels1789300000000`.

| Writer | Write |
|---|---|
| Join (first participant), or the server opening a bot-only duel (no seat joined) | `reserved_duels` row (`joined_at`) + participant rows. When the write reports an error the server checks whether the row was committed: if so the room opens; otherwise (or unknown) the room is closed as `room_closed` and the key released |
| Join (later participant) | `UPDATE reserved_duel_participants SET joined_at … WHERE joined_at IS NULL`; zero rows with neither `reconnect` nor an open lobby → JOINERROR |
| First duel start | `started_at`, `match_id`, only while the row is still open |
| Plugin `reserved-duels` (`GAME_OVER` with `reservationId`) | `outcome` `decided` / `draw`, `winner_seat`, `reason` (last game's win reason), `duels`, `started_at` when still empty |
| `FinalizeYGOProRoom` (room closed with no game over) | `outcome = abandoned`, `abandoned_by_seat`, `reason`; `started_at` too when the duel had started, so a quit right after the start is a started duel, never a pre-start void |
| Boot (`bootstrapReservedDuels`) | open rows of this instance → `abandoned` / `server_restart` |

Every terminal write is `… WHERE ended_at IS NULL`, and the core writes an abandon only when the room never dispatched a game over, so the plugin and the core never both close a row.

### Abandon reasons

| Reason | Seat | Cause |
|---|---|---|
| `disconnect` | the leaver | a human left (any time without `reconnect`; the last human with it; a cancelled match in the abandon grace) |
| `no_show` | first absent, else first unready human seat | lobby timeout |
| `lobby_absent` | the seat that was not in the room | an open lobby's deadline, with the other seat in the room |
| `lobby_outwaited` | the seat that spent less time in the room | an open lobby's deadline, with nobody in the room |
| `lobby_unready` | the seat that was not ready, else the one that spent less time in the room | an open lobby's deadline, with both seats in the room |
| `bot_unavailable` | null | WindBot off, bot request failed, bot dropped, or the lobby timed out with every human ready |
| `room_closed` | null | any other teardown, or an unplayable reservation (unknown format, format contradicting the mode) |
| `server_restart` | null | boot sweep |

## Open lobbies

With `options.lobby: "open_until_deadline"` the room of two human seats outlives its players until the first duel starts:

- A human leaving, the last one included, leaves the room and the Redis key in place. The same seat may join again with the same password. Once the first duel has started, leaving follows `options.reconnect` as in any other reserved room.
- The duel starts as in any reserved room: both seats taken and ready.
- At the deadline, with no duel started, the room ends as `abandoned` and `abandoned_by_seat` is the seat that lost it:
  - one seat in the room: the other seat loses (`lobby_absent`);
  - both in the room: the seat that is not ready loses, else the one that spent less time in the room (`lobby_unready`);
  - nobody in the room: the seat that spent less time in it loses (`lobby_outwaited`).
  - Equal times go against the seat that came later. When no seat ever entered, the room ends as `no_show`.
- "In the room" is a seat taken by an open connection. The time each seat spent there is kept in memory and is lost with the process: after a restart the row is closed as `server_restart`.
- A seat that never joined keeps `reserved_duel_participants.joined_at` null, so a reader can tell it from one that came and lost the lobby.
- While nobody is in the room it is left out of the room snapshots, whatever `options.listed` says.

## Bot-only duels

No human can claim a reservation whose two seats are bots, so its issuer announces it after writing the key: `PUBLISH duel:reservation:open <id>`. Every instance subscribes to that channel on a connection of its own (`RedisReservationOpenSubscriber`, started by `bootstrapBotReservedDuels`); the atomic server claim picks one, which opens the room with no creating socket (`OpenBotReservedDuel`), records the rows with no seat joined and requests both bots, each with its seat in its join token. From there it is an ordinary reserved room: the duel starts when both bots are seated and ready, the plugin records the game over, and a bot that fails, drops or never comes ends it as `bot_unavailable`. The room hands out no reconnection tokens.

- Only `single`: WindBot never submits a side deck, so a match would stall between duels.
- Two different bot names: the lobby refuses a second player with a name already seated.
- Pub/sub keeps no backlog. An announcement made while no instance listens is lost; the reservation then expires unclaimed (10 min TTL) and the issuer finds no row for it.
- Watchers are admitted under `options.spectators` as in any reserved room.

## Requirements

Reserved duels turn on when Postgres (`RANK_ENABLED=true`) and Redis (`USE_REDIS=true`, `REDIS_URI`) are both configured. Otherwise every `rv#` join is refused. Bot-only duels also need WindBot (`ENABLE_WINDBOT=true`); without it nobody subscribes to the open channel.
