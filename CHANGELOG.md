# Changelog

## [2.21.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.20.0...v2.21.0) (2026-12-31)


### ✨ Features

* **matchmaking:** add the goat ranked queue ([#550](https://github.com/diangogav/EDOpro-server-ts/issues/550)) ([346a53f](https://github.com/diangogav/EDOpro-server-ts/commit/346a53fceb88a4bf2373d2ee978541111060f7c4))
* **reserved-duels:** keep a lobby open until a deadline ([#548](https://github.com/diangogav/EDOpro-server-ts/issues/548)) ([8478886](https://github.com/diangogav/EDOpro-server-ts/commit/847888631bd86769c9c5294cc7ef3623cd7735c2))

## [2.20.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.19.0...v2.20.0) (2026-12-28)


### ✨ Features

* **bots:** add the week 4 advent bosses to the botlist ([#539](https://github.com/diangogav/EDOpro-server-ts/issues/539)) ([55fc9ac](https://github.com/diangogav/EDOpro-server-ts/commit/55fc9ac727955e9d400bac9c0bf4e7e63178c1b0))
* **chronicles:** list the bot of the first visiting god ([#541](https://github.com/diangogav/EDOpro-server-ts/issues/541)) ([61ff0b7](https://github.com/diangogav/EDOpro-server-ts/commit/61ff0b7412307f72b3dff956bba5ff09d1d85e9e))
* **http:** accept duel performance summaries from the client ([#536](https://github.com/diangogav/EDOpro-server-ts/issues/536)) ([a172d49](https://github.com/diangogav/EDOpro-server-ts/commit/a172d4955cf2d80a566421e5bfe806c62f701a49))
* **http:** log diagnostics reported by the player client ([#526](https://github.com/diangogav/EDOpro-server-ts/issues/526)) ([065c05a](https://github.com/diangogav/EDOpro-server-ts/commit/065c05a7984fb531042dae06b7b5f68198f714be))
* **http:** log the first-duel funnel steps reported by the player client ([#527](https://github.com/diangogav/EDOpro-server-ts/issues/527)) ([e6655f0](https://github.com/diangogav/EDOpro-server-ts/commit/e6655f061554b6a09fb39c4731db8ae124238a06))
* **rating:** keep Elo continuous across seasons ([#521](https://github.com/diangogav/EDOpro-server-ts/issues/521)) ([4a57acb](https://github.com/diangogav/EDOpro-server-ts/commit/4a57acbfd77fa06f867df2cc698fd1f19cd43bfb))
* **replays:** archive finished match replays in R2 through a plugin ([#543](https://github.com/diangogav/EDOpro-server-ts/issues/543)) ([04e5983](https://github.com/diangogav/EDOpro-server-ts/commit/04e5983a9f312e9f4da6ba32ebd7a59ce139cd04))
* **rooms:** add the chronicles format and its campaign bots ([#535](https://github.com/diangogav/EDOpro-server-ts/issues/535)) ([f15b7c2](https://github.com/diangogav/EDOpro-server-ts/commit/f15b7c2a01034ae45e8039ad1317c90af5b5f30e))
* **rooms:** cap the ranked turn clock at 240 seconds ([#540](https://github.com/diangogav/EDOpro-server-ts/issues/540)) ([7076d87](https://github.com/diangogav/EDOpro-server-ts/commit/7076d87bb5b52905dfacb004997ab929b57fb222))
* **socket:** log the close code and who closed on disconnect ([bd4db73](https://github.com/diangogav/EDOpro-server-ts/commit/bd4db735740a0063889add878fbea5e5e2d93b36))
* **windbot:** add the Advent week 2 bots to the botlist ([#532](https://github.com/diangogav/EDOpro-server-ts/issues/532)) ([a68823b](https://github.com/diangogav/EDOpro-server-ts/commit/a68823b1d0f589dd55244ad7f70b74177ebde1a1))
* **windbot:** add the Advent week 3 bots to the botlist ([#534](https://github.com/diangogav/EDOpro-server-ts/issues/534)) ([cf8fd58](https://github.com/diangogav/EDOpro-server-ts/commit/cf8fd58366b2190e0a332afb331f37625432c14c))
* **ygopro:** expand packed room codes in the join pass ([#547](https://github.com/diangogav/EDOpro-server-ts/issues/547)) ([f0b2548](https://github.com/diangogav/EDOpro-server-ts/commit/f0b25486c09cff449f825304470c0c957fb6c542))
* **ygopro:** trace replay decisions in the WindBot log format ([#546](https://github.com/diangogav/EDOpro-server-ts/issues/546)) ([3219396](https://github.com/diangogav/EDOpro-server-ts/commit/3219396cf80d6369408b5d3a58cec53767e3bb11))


### 🐛 Bug Fixes

* **logger:** keep the real error and its cause in logs ([#537](https://github.com/diangogav/EDOpro-server-ts/issues/537)) ([b597f27](https://github.com/diangogav/EDOpro-server-ts/commit/b597f2711cf8e166f2ea09f7e7223dc9c65795a3))
* **ocgcore:** stop advancing once a won duel frees its core ([#545](https://github.com/diangogav/EDOpro-server-ts/issues/545)) ([f7c8c11](https://github.com/diangogav/EDOpro-server-ts/commit/f7c8c113bf183064e43f748314f199a5fe803d42))
* **reconnect:** resend card confirmations before the pending prompt ([#531](https://github.com/diangogav/EDOpro-server-ts/issues/531)) ([502b1d8](https://github.com/diangogav/EDOpro-server-ts/commit/502b1d8097aed7222a612e9bc901d6c0b33f898b))
* **reconnect:** send the seat's deck on account resume in every phase ([#530](https://github.com/diangogav/EDOpro-server-ts/issues/530)) ([e3a7ad6](https://github.com/diangogav/EDOpro-server-ts/commit/e3a7ad6038cb482d8652a111b1df804f39f120f5))
* **resources:** copy the Graverobber script fix over the base script ([#544](https://github.com/diangogav/EDOpro-server-ts/issues/544)) ([f487c20](https://github.com/diangogav/EDOpro-server-ts/commit/f487c207ccb3d37a3f15211832e87dc0fa542ea2))
* **resources:** take the Master Duel ban list from evolution-assets ([#528](https://github.com/diangogav/EDOpro-server-ts/issues/528)) ([40bde80](https://github.com/diangogav/EDOpro-server-ts/commit/40bde80a5ef7ac271eec6b7b58216e320ed7ad33))
* **room:** close the duel start gaps a modified client could use ([#519](https://github.com/diangogav/EDOpro-server-ts/issues/519)) ([b95a5ce](https://github.com/diangogav/EDOpro-server-ts/commit/b95a5ced4ccd987c283887533bdce563992a3628))
* **room:** let the host start a full tag room ([#524](https://github.com/diangogav/EDOpro-server-ts/issues/524)) ([1667f6d](https://github.com/diangogav/EDOpro-server-ts/commit/1667f6d66a0bb30b801061c0832f3ea3f1f66f28))
* **rooms:** announce and clean up every reserved duel in the live room list ([#538](https://github.com/diangogav/EDOpro-server-ts/issues/538)) ([e292908](https://github.com/diangogav/EDOpro-server-ts/commit/e2929085a6094f5ce5edb1512445f8d18f5837d1))
* **ygopro:** skip the card-load worker when no card source changed ([#533](https://github.com/diangogav/EDOpro-server-ts/issues/533)) ([dfeb04b](https://github.com/diangogav/EDOpro-server-ts/commit/dfeb04b003bd60e0b1acda857f76baa9fa763441))


### ⏪ Reverts

* restore the format turn clock in ranked rooms ([#542](https://github.com/diangogav/EDOpro-server-ts/issues/542)) ([fde51b7](https://github.com/diangogav/EDOpro-server-ts/commit/fde51b799ff51a39268d9471ffd5244877707ed6))

## [2.19.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.18.0...v2.19.0) (2026-11-30)


### ✨ Features

* **accounts:** gate room chat and ranked play on verified accounts ([#507](https://github.com/diangogav/EDOpro-server-ts/issues/507)) ([c3e74f3](https://github.com/diangogav/EDOpro-server-ts/commit/c3e74f30a0e74f31f5ea46e2437bde77a0450476))
* **deck:** apply the official Skill Card rules to decks and side decking ([#501](https://github.com/diangogav/EDOpro-server-ts/issues/501)) ([425f3a4](https://github.com/diangogav/EDOpro-server-ts/commit/425f3a4b714951d6ca153d9325a1603ed0f2d7ad))
* **edopro-bridge:** seat YGOPro clients in 2v2 tag and relay rooms ([#511](https://github.com/diangogav/EDOpro-server-ts/issues/511)) ([cabd1f4](https://github.com/diangogav/EDOpro-server-ts/commit/cabd1f4a0c6d726fa46921ce0b32d9ab0956fe8c))
* **presence:** let a challenge be a best of three ([#513](https://github.com/diangogav/EDOpro-server-ts/issues/513)) ([d08dc99](https://github.com/diangogav/EDOpro-server-ts/commit/d08dc9971b397606712cf893d3ff82082fbcb127))
* **presence:** online list and direct challenges ([#506](https://github.com/diangogav/EDOpro-server-ts/issues/506)) ([8c71b78](https://github.com/diangogav/EDOpro-server-ts/commit/8c71b78a084e4e6be730fa93086e07de517a4b0f))
* **reconnect:** let a verified player resume their seat from another device ([#515](https://github.com/diangogav/EDOpro-server-ts/issues/515)) ([7f61e7a](https://github.com/diangogav/EDOpro-server-ts/commit/7f61e7a5566b438e69de4c2d39314e4b8f5585be))
* **reconnect:** send the seat's deck when resuming during side decking ([#517](https://github.com/diangogav/EDOpro-server-ts/issues/517)) ([61d5e21](https://github.com/diangogav/EDOpro-server-ts/commit/61d5e215065f4c920da0ff3eb946bd432d24646f))
* **reconnect:** tell the turn number to a player who rejoins by token ([#504](https://github.com/diangogav/EDOpro-server-ts/issues/504)) ([8a5348d](https://github.com/diangogav/EDOpro-server-ts/commit/8a5348ddc93f0cb4b48f2cde30cddfdfcaa56c89))
* **reserved-duels:** open reserved duels between two bots ([#512](https://github.com/diangogav/EDOpro-server-ts/issues/512)) ([ab6ae5c](https://github.com/diangogav/EDOpro-server-ts/commit/ab6ae5c59957d9828412565a5f73842968352a12))
* **windbot:** add the Advent week 1 bots to the botlist ([#518](https://github.com/diangogav/EDOpro-server-ts/issues/518)) ([8481b72](https://github.com/diangogav/EDOpro-server-ts/commit/8481b7225617a88dc56cdb2400a0d259ee1b8b68))
* **ygopro:** create Speed Duel rooms on the EDOPro core from a join command ([#502](https://github.com/diangogav/EDOpro-server-ts/issues/502)) ([e317b72](https://github.com/diangogav/EDOpro-server-ts/commit/e317b725182290a7de089785e36b0232e3faf6de))
* **ygopro:** let a bridged client play Speed Duels with Skills ([#499](https://github.com/diangogav/EDOpro-server-ts/issues/499)) ([2e7574c](https://github.com/diangogav/EDOpro-server-ts/commit/2e7574c686f79d6abff665a103d564b6bdd50509))


### 🐛 Bug Fixes

* **edopro:** restore the room, the field and the Skills on a token rejoin ([#503](https://github.com/diangogav/EDOpro-server-ts/issues/503)) ([12ce322](https://github.com/diangogav/EDOpro-server-ts/commit/12ce32259cb00baf3ca7d050278e9fc202b8fb31))
* **reconnect:** close a superseded EDOPro seat with 4001 and send its ban list ([#516](https://github.com/diangogav/EDOpro-server-ts/issues/516)) ([30fe23d](https://github.com/diangogav/EDOpro-server-ts/commit/30fe23df899c6d62e44e77cafe0944edf35cd3e8))
* **ygopro:** clear the reconnecting mark after a by-name rejoin between duels ([#505](https://github.com/diangogav/EDOpro-server-ts/issues/505)) ([839c8f8](https://github.com/diangogav/EDOpro-server-ts/commit/839c8f890e395ab4adba45a413dcf32caa90bfd2))

## [2.18.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.17.0...v2.18.0) (2026-11-19)


### ✨ Features

* **achievements:** add a backfill script that replays ranked history into gameplay achievements ([#407](https://github.com/diangogav/EDOpro-server-ts/issues/407)) ([0a9dfe6](https://github.com/diangogav/EDOpro-server-ts/commit/0a9dfe653199f798ca981c990b0b008712ebdac9))
* **achievements:** announce unlocks to the room before the duel ends ([#409](https://github.com/diangogav/EDOpro-server-ts/issues/409)) ([584e84e](https://github.com/diangogav/EDOpro-server-ts/commit/584e84e76d93f9f2edf552ea86e024c9e1042b5e))
* **achievements:** award gameplay achievements when a ranked match ends ([d07ed31](https://github.com/diangogav/EDOpro-server-ts/commit/d07ed3129f3727cf447817cd89bac1d1ab4e6e46))
* **achievements:** award gameplay achievements when a ranked match ends ([d1b28d5](https://github.com/diangogav/EDOpro-server-ts/commit/d1b28d58852e50b2eabd0a2dcf07f6e5c87b0c9c))
* **achievements:** publish an achievement unlocked event after each award ([#408](https://github.com/diangogav/EDOpro-server-ts/issues/408)) ([731d466](https://github.com/diangogav/EDOpro-server-ts/commit/731d466877ea30bae101d97cf14fd55b81e30cb4))
* **achievements:** send an unlock frame to the player before the duel ends ([#410](https://github.com/diangogav/EDOpro-server-ts/issues/410)) ([fd1c87b](https://github.com/diangogav/EDOpro-server-ts/commit/fd1c87b240cec4479744e2e7e46d164c8d647b9e))
* add negotiated public lobby invitations ([#413](https://github.com/diangogav/EDOpro-server-ts/issues/413)) ([ddba86c](https://github.com/diangogav/EDOpro-server-ts/commit/ddba86cf1083975adec167ab00b0b1dd4114c9c6))
* **ban-list:** use the newest TCG list and load the TCG bridge from evolution-assets ([#450](https://github.com/diangogav/EDOpro-server-ts/issues/450)) ([8c783a2](https://github.com/diangogav/EDOpro-server-ts/commit/8c783a237e96291656b45b5bdc343927ba97b411))
* **edopro:** seat a deck whose unreleased cards EDOPro numbers differently ([#496](https://github.com/diangogav/EDOpro-server-ts/issues/496)) ([66fc296](https://github.com/diangogav/EDOpro-server-ts/commit/66fc29672149863f0dc89045bee3f9f154c19895))
* **emotes:** relay any emote id up to 48 bytes without a server catalog ([#418](https://github.com/diangogav/EDOpro-server-ts/issues/418)) ([7a8886b](https://github.com/diangogav/EDOpro-server-ts/commit/7a8886b43ac813a058ae9a3ff7349568b2a9130b))
* **matchmaking:** add a Genesys ranked queue ([#491](https://github.com/diangogav/EDOpro-server-ts/issues/491)) ([b7c161e](https://github.com/diangogav/EDOpro-server-ts/commit/b7c161ee0a533074d909e67f59639d1a36dec725))
* **matchmaking:** add opt-in accept step before seating a human match ([#428](https://github.com/diangogav/EDOpro-server-ts/issues/428)) ([8a497de](https://github.com/diangogav/EDOpro-server-ts/commit/8a497de9e03e36f3721e271b66a627e79042266c))
* **matchmaking:** expose per-format queue depth ([#427](https://github.com/diangogav/EDOpro-server-ts/issues/427)) ([29ffdba](https://github.com/diangogav/EDOpro-server-ts/commit/29ffdba93efb9bff2f1920c0441840f12a5522a9))
* **matchmaking:** let the client opt into the bot fallback and choose its delay ([#423](https://github.com/diangogav/EDOpro-server-ts/issues/423)) ([25d8af0](https://github.com/diangogav/EDOpro-server-ts/commit/25d8af0c4ac065c2e028142eb1264d5220519804))
* **matchmaking:** raise the bot fallback delay maximum to 20 minutes ([#424](https://github.com/diangogav/EDOpro-server-ts/issues/424)) ([beb8485](https://github.com/diangogav/EDOpro-server-ts/commit/beb84858ebbc7f42dda3bddda8b86e4d6d0cd05f))
* **matchmaking:** wait 60 seconds for a human before offering a bot ([#422](https://github.com/diangogav/EDOpro-server-ts/issues/422)) ([3d77916](https://github.com/diangogav/EDOpro-server-ts/commit/3d779166b535e4c1b78cdf115a12c2e4ce6f5632))
* **metrics:** expose live thread and child process counts ([#469](https://github.com/diangogav/EDOpro-server-ts/issues/469)) ([9a268d5](https://github.com/diangogav/EDOpro-server-ts/commit/9a268d5aa0771a463acd48c8594abbc3c601404b))
* **metrics:** measure CPU and memory per duel and serve /metrics ([#467](https://github.com/diangogav/EDOpro-server-ts/issues/467)) ([e139830](https://github.com/diangogav/EDOpro-server-ts/commit/e1398305a775d9ee9f9a86a7af3b645a5fe40927))
* **rank:** add group window backfill with chronological Elo replay ([#426](https://github.com/diangogav/EDOpro-server-ts/issues/426)) ([d67887f](https://github.com/diangogav/EDOpro-server-ts/commit/d67887f4d8a4bd6272b523ff31116a03726c77c8))
* **rating:** announce start ratings at STOC_DUEL_START ([#451](https://github.com/diangogav/EDOpro-server-ts/issues/451)) ([d77eb2e](https://github.com/diangogav/EDOpro-server-ts/commit/d77eb2e2e6d5d2410abcd44c28c2761384bdb6ea))
* **reserved-duel:** add reservation domain model and store ports ([#443](https://github.com/diangogav/EDOpro-server-ts/issues/443)) ([1aa2f31](https://github.com/diangogav/EDOpro-server-ts/commit/1aa2f311aa8c8047c16b0eecfd3a474ffc77948a))
* **reserved-duel:** add reserved duel session, Redis store and Postgres repository ([#444](https://github.com/diangogav/EDOpro-server-ts/issues/444)) ([805b248](https://github.com/diangogav/EDOpro-server-ts/commit/805b248da3f9f90093aa873d6e80a6100d1132e7))
* **reserved-duel:** boot reserved duels and record results on game over ([#445](https://github.com/diangogav/EDOpro-server-ts/issues/445)) ([4d31e8f](https://github.com/diangogav/EDOpro-server-ts/commit/4d31e8f089cf6974c18c79d1f835b8f8e883e7e9))
* **reserved-duel:** let a reservation set the seconds per turn ([#488](https://github.com/diangogav/EDOpro-server-ts/issues/488)) ([9f91e97](https://github.com/diangogav/EDOpro-server-ts/commit/9f91e978061c524597471019aa1802180e4900b4))
* **stats:** record the WS handshake client per match ([#440](https://github.com/diangogav/EDOpro-server-ts/issues/440)) ([c5df4c2](https://github.com/diangogav/EDOpro-server-ts/commit/c5df4c27666a7eb500f1f33aff7efcba60e59ded))
* **unranked-match:** store registered player ids on unranked matches ([#433](https://github.com/diangogav/EDOpro-server-ts/issues/433)) ([6074e57](https://github.com/diangogav/EDOpro-server-ts/commit/6074e5750bfc3c6a8270ade00221a7c240e0c059))
* **windbot:** add the Halloween horde bots to the botlist ([#449](https://github.com/diangogav/EDOpro-server-ts/issues/449)) ([8cda987](https://github.com/diangogav/EDOpro-server-ts/commit/8cda987826d8082de6d75312bbead207cfe461d7))
* **windbot:** send Genesys rooms to a Genesys bot pool ([#490](https://github.com/diangogav/EDOpro-server-ts/issues/490)) ([699689e](https://github.com/diangogav/EDOpro-server-ts/commit/699689e1aa80e92c00797da786440be606029db3))
* **ygopro:** add tcgsegoc room option for TCG SEGOC rulings ([#441](https://github.com/diangogav/EDOpro-server-ts/issues/441)) ([785ba81](https://github.com/diangogav/EDOpro-server-ts/commit/785ba81e55b3f175d8fb0dad72429ccc010866db))
* **ygopro:** add the goat2005 room option for the fork core DUEL_GOAT_2005 flag ([#471](https://github.com/diangogav/EDOpro-server-ts/issues/471)) ([04669e2](https://github.com/diangogav/EDOpro-server-ts/commit/04669e2e599ecf73cfedac9f8e6de0de0191a26b))
* **ygopro:** join EDOPro rooms from the YGOPro server ([#492](https://github.com/diangogav/EDOpro-server-ts/issues/492)) ([c117d8b](https://github.com/diangogav/EDOpro-server-ts/commit/c117d8bc1af4dd1d2c009a452dea1d8dbeac746b))
* **ygopro:** open reserved duel rooms from rv# joins ([#448](https://github.com/diangogav/EDOpro-server-ts/issues/448)) ([f2e4224](https://github.com/diangogav/EDOpro-server-ts/commit/f2e422408cc5e433bcfb6a48453d04781fc3f21b))
* **ygopro:** record who ended a reserved room ([#447](https://github.com/diangogav/EDOpro-server-ts/issues/447)) ([71bec61](https://github.com/diangogav/EDOpro-server-ts/commit/71bec61895968116f8c67b00e24edc32ec0f85dd))
* **ygopro:** run reserved rooms with fixed seats, deck lock and server start ([#446](https://github.com/diangogav/EDOpro-server-ts/issues/446)) ([494fb5e](https://github.com/diangogav/EDOpro-server-ts/commit/494fb5e38c6687238c6b5778beca7ef7021d0a29))
* **ygopro:** serve the Goat Format (goat/gt tokens) ([#473](https://github.com/diangogav/EDOpro-server-ts/issues/473)) ([69624b9](https://github.com/diangogav/EDOpro-server-ts/commit/69624b9de5ed3950fc4a1e78f05de3525884571e))


### 🐛 Bug Fixes

* **achievements:** make awards self-healing and serialize them per player ([14ba8e4](https://github.com/diangogav/EDOpro-server-ts/commit/14ba8e4b12e75ff10c65ffdecbda622291eb596a))
* **achievements:** never re-award a gameplay achievement the player already holds ([4f00f4f](https://github.com/diangogav/EDOpro-server-ts/commit/4f00f4fe56de3490636724821b2ff3f20f6c6e30))
* **achievements:** rely on the held-achievements check for idempotency ([d1b399d](https://github.com/diangogav/EDOpro-server-ts/commit/d1b399d54d18d9de40117df8d2d92dbe08ef518c))
* **basic-stats:** credit ranked stats to the seat account, not the nickname ([#480](https://github.com/diangogav/EDOpro-server-ts/issues/480)) ([5c3e212](https://github.com/diangogav/EDOpro-server-ts/commit/5c3e21278c526e982f04eefdf2230a57f191ca17))
* correct room card-scope rule values ([#437](https://github.com/diangogav/EDOpro-server-ts/issues/437)) ([cd2021d](https://github.com/diangogav/EDOpro-server-ts/commit/cd2021d639181cdd36ae2c7a09f6b971f52f0062))
* **docker:** pass the YGOPro port and a seconds rate-limit window in the prod compose ([#453](https://github.com/diangogav/EDOpro-server-ts/issues/453)) ([f7291ed](https://github.com/diangogav/EDOpro-server-ts/commit/f7291ed61a54a12c77d4792f5d9a0dc71de1dda6))
* **edopro:** accept duel responses only from the awaited duelist ([#478](https://github.com/diangogav/EDOpro-server-ts/issues/478)) ([b2b176a](https://github.com/diangogav/EDOpro-server-ts/commit/b2b176aae4241621aa4a3946dedb65f7b04f74d8))
* **edopro:** accept the side deck of a client seated from the YGOPro server ([#494](https://github.com/diangogav/EDOpro-server-ts/issues/494)) ([128bd5f](https://github.com/diangogav/EDOpro-server-ts/commit/128bd5f8a00fc79762986b7066e35f02991dd2fb))
* **edopro:** drop the undrained MessageProcessor on room sockets ([#483](https://github.com/diangogav/EDOpro-server-ts/issues/483)) ([f43e771](https://github.com/diangogav/EDOpro-server-ts/commit/f43e771c7574e6cbef4963c829d2ba206b8daa2d))
* **edopro:** enforce host-only kick and account-bound ranked seats ([#479](https://github.com/diangogav/EDOpro-server-ts/issues/479)) ([7f73273](https://github.com/diangogav/EDOpro-server-ts/commit/7f7327312c48b7fcd7c4a413d9d8c62ff9ea4762))
* **edopro:** limit room creation to one room per connection ([#481](https://github.com/diangogav/EDOpro-server-ts/issues/481)) ([b4070dc](https://github.com/diangogav/EDOpro-server-ts/commit/b4070dc23e59219eaac808e3ecbca2a3a974276c))
* **liveness:** fast dead-peer detection and honest abandon grace ([#421](https://github.com/diangogav/EDOpro-server-ts/issues/421)) ([31de7f5](https://github.com/diangogav/EDOpro-server-ts/commit/31de7f5140ff86ca51f9a6f8059e927730171db5))
* **matchmaking:** track matched sessions and check bans on HTTP enqueue ([#482](https://github.com/diangogav/EDOpro-server-ts/issues/482)) ([00c8497](https://github.com/diangogav/EDOpro-server-ts/commit/00c849751a21a5b6e51eafb834941a761efeea87))
* **messages:** keep frame parsing linear and make the log level configurable ([#484](https://github.com/diangogav/EDOpro-server-ts/issues/484)) ([e3e485c](https://github.com/diangogav/EDOpro-server-ts/commit/e3e485cdbd5495dc0e831b61f02f915b9c54f216))
* preserve team clocks across reconnect ([#415](https://github.com/diangogav/EDOpro-server-ts/issues/415)) ([bfa9579](https://github.com/diangogav/EDOpro-server-ts/commit/bfa9579a8398896e10240090606473ccb23a2c32))
* publish exact YGOPro banlist indices ([#414](https://github.com/diangogav/EDOpro-server-ts/issues/414)) ([fbaa8ab](https://github.com/diangogav/EDOpro-server-ts/commit/fbaa8abb82892e33c2d30539d27481a02633bf7b))
* **rank:** keep each server's newest list feeding onlyCurrent groups ([#425](https://github.com/diangogav/EDOpro-server-ts/issues/425)) ([020bc4e](https://github.com/diangogav/EDOpro-server-ts/commit/020bc4ea6feb02a5aeec0ffc0764d711d817322d))
* **reconnect:** fixed per-match token, account-bound reconnects and redacted logs ([#420](https://github.com/diangogav/EDOpro-server-ts/issues/420)) ([b07383d](https://github.com/diangogav/EDOpro-server-ts/commit/b07383df95792f583fe36fca0b774511afeff5bd))
* **room:** write each EDOPro core command once after stdin backpressure ([#465](https://github.com/diangogav/EDOpro-server-ts/issues/465)) ([a97342d](https://github.com/diangogav/EDOpro-server-ts/commit/a97342dc9bb4caf2553cd592c112bba547f5d789))
* **ygopro:** accept one duel response per prompt ([#486](https://github.com/diangogav/EDOpro-server-ts/issues/486)) ([4012842](https://github.com/diangogav/EDOpro-server-ts/commit/4012842e66f7ebd83fca32ba6a3e0ffaa71c8d0f))
* **ygopro:** announce swapped Tag chat and emote senders by team seat ([b4ae0d3](https://github.com/diangogav/EDOpro-server-ts/commit/b4ae0d30a98ea9f280548cbfd950cb20ee966eb5))
* **ygopro:** limit each connection to one join handler and one room ([#485](https://github.com/diangogav/EDOpro-server-ts/issues/485)) ([fe364fb](https://github.com/diangogav/EDOpro-server-ts/commit/fe364fbd1c2a462cdab2a9a5bc45ee5f8cf3a72c))
* **ygopro:** match the ban list of an EDOPro room whose hash has the high bit set ([#498](https://github.com/diangogav/EDOpro-server-ts/issues/498)) ([f7c72d6](https://github.com/diangogav/EDOpro-server-ts/commit/f7c72d686e57e173173d2397c92a010dc3de6fe0))
* **ygopro:** reload named card pools on the periodic refresh ([#412](https://github.com/diangogav/EDOpro-server-ts/issues/412)) ([ae0b329](https://github.com/diangogav/EDOpro-server-ts/commit/ae0b329d1603da81d534f99c44fba16beea21d4b))
* **ygopro:** remove unserved formats and play JTP under master rule 1 ([#439](https://github.com/diangogav/EDOpro-server-ts/issues/439)) ([f2b5a87](https://github.com/diangogav/EDOpro-server-ts/commit/f2b5a877dfa6f262be68677b3e3f24033ac1c304))
* **ygopro:** search prerelease extensions before the standard pool ([#429](https://github.com/diangogav/EDOpro-server-ts/issues/429)) ([bdaeb58](https://github.com/diangogav/EDOpro-server-ts/commit/bdaeb58bcddc8c2385c5089690e305bd718e397c))
* **ygopro:** show the mode and ban list of an EDOPro room in its lobby ([#497](https://github.com/diangogav/EDOpro-server-ts/issues/497)) ([51e1ee2](https://github.com/diangogav/EDOpro-server-ts/commit/51e1ee208696dbceb8dab572010bbbca4793291e))

## [2.17.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.16.0...v2.17.0) (2026-10-06)


### Features

* **basic-stats:** write points_ledger applied rows atomically with player_stats ([3c56af0](https://github.com/diangogav/EDOpro-server-ts/commit/3c56af02fb476ef6b655cd901ae8501f41701922))
* **basic-stats:** write points_ledger applied rows atomically with player_stats ([8f5b3fa](https://github.com/diangogav/EDOpro-server-ts/commit/8f5b3fa32266ad9c03ad029d8286b7435d68e3f7))
* **chat:** overhaul system chat messages with a unified color grammar ([#353](https://github.com/diangogav/EDOpro-server-ts/issues/353)) ([847635d](https://github.com/diangogav/EDOpro-server-ts/commit/847635de185295ce01a5be0a7224cc075bacd3a5))
* **join:** add watch-by-id spectator command ([#344](https://github.com/diangogav/EDOpro-server-ts/issues/344)) ([11fa461](https://github.com/diangogav/EDOpro-server-ts/commit/11fa4618af50756da8430499647d3a3282c234a2))
* match annulment ledger ([#372](https://github.com/diangogav/EDOpro-server-ts/issues/372)) ([32a5cba](https://github.com/diangogav/EDOpro-server-ts/commit/32a5cbae94b4fc102cc22830a522fa32cd561cb3))
* match annulment ledger (tracker, do not merge yet) ([32a5cba](https://github.com/diangogav/EDOpro-server-ts/commit/32a5cbae94b4fc102cc22830a522fa32cd561cb3))
* **matchmaking:** add matchmaking wire protocol module ([d8deefe](https://github.com/diangogav/EDOpro-server-ts/commit/d8deefedaa5a9d85a1e30a1796c1313267549a04))
* **matchmaking:** harden the queue surface and reserve match seats ([#343](https://github.com/diangogav/EDOpro-server-ts/issues/343)) ([01dcb96](https://github.com/diangogav/EDOpro-server-ts/commit/01dcb9673e556c0fdf32d9f2e84dbdba058b2c22))
* **matchmaking:** prove pairing end to end and emit observability events ([#394](https://github.com/diangogav/EDOpro-server-ts/issues/394)) ([c39539c](https://github.com/diangogav/EDOpro-server-ts/commit/c39539cebc6c0279522664b23154533e0e175bcf))
* **matchmaking:** socket-native ranked matchmaking over TCP and WebSocket ([66a51a4](https://github.com/diangogav/EDOpro-server-ts/commit/66a51a4585de5602104b217d218775be0acdb490))
* **player-stats:** add transactional port with ladder locking and ledger insert ([315bdcb](https://github.com/diangogav/EDOpro-server-ts/commit/315bdcb698cdcb7ba5f4e901d18d1b33c67bfcff))
* **player-stats:** add transactional port with ladder locking and ledger insert ([c85c9e3](https://github.com/diangogav/EDOpro-server-ts/commit/c85c9e39c04071e08573cd1527b7e92499016960))
* **points-ledger:** add backfill script shell with dry-run and apply modes ([68a0efe](https://github.com/diangogav/EDOpro-server-ts/commit/68a0efe705867186f2625f0fabd18fe925e588a9))
* **points-ledger:** add backfill script shell with dry-run and apply modes ([e81bf13](https://github.com/diangogav/EDOpro-server-ts/commit/e81bf137db18dd2235dc7ce478874003b701df78))
* **points-ledger:** add pure backfill planner with lookup-only rank resolution ([1f7e495](https://github.com/diangogav/EDOpro-server-ts/commit/1f7e495e6d0883b4e39776a26e4c3b7531a4b05b))
* **points-ledger:** add pure backfill planner with lookup-only rank resolution ([e4280db](https://github.com/diangogav/EDOpro-server-ts/commit/e4280db46a609590accab219267c7ccb553fa4ac))
* **points-ledger:** add reconciliation report builder and wire it into backfill ([c236181](https://github.com/diangogav/EDOpro-server-ts/commit/c236181d0c9395267f88be56e57b7fe019e426a2))
* **points-ledger:** add reconciliation report builder and wire it into backfill ([9c6a64a](https://github.com/diangogav/EDOpro-server-ts/commit/9c6a64ac15aa1dcb732c1b6b360a9710b44033bf))
* **rank:** configurable group ranks fed by current ban lists ([a8de0fb](https://github.com/diangogav/EDOpro-server-ts/commit/a8de0fb8198f2458df47002e71fa14ecce4a5a0e))
* **rank:** configurable group ranks fed by current ban lists ([2828c06](https://github.com/diangogav/EDOpro-server-ts/commit/2828c0603ebe73449bd416fff4211773e8abfa6b))
* **rank:** give single-list formats their own ladder ([6bd9f6b](https://github.com/diangogav/EDOpro-server-ts/commit/6bd9f6b93d5b7b25d1f206f40d19280bab61fdbe))
* **rank:** key player stats and ratings by rank_id ([a05536f](https://github.com/diangogav/EDOpro-server-ts/commit/a05536f83b90889e05a687df7d9a47b8e453bab1))
* **rank:** key player stats and ratings by rank_id ([a9f0c44](https://github.com/diangogav/EDOpro-server-ts/commit/a9f0c447b3b048b07a6c43f8b943e19d4883cbb7))
* **rank:** let formats reach the ban lists they retired ([d34f5ff](https://github.com/diangogav/EDOpro-server-ts/commit/d34f5ff73dd1f7130251bdb5b0d907ebba5f0584))
* **rank:** let formats reach the ban lists they retired ([d35c2f2](https://github.com/diangogav/EDOpro-server-ts/commit/d35c2f285f03d0e591d8e87e6abb9b344a927323))
* **rank:** normalize JTP to the canonical evolution-assets lists ([d742ae7](https://github.com/diangogav/EDOpro-server-ts/commit/d742ae799d2ccf537cd67e3fa9bfa5e95cd4c9b6))
* **rank:** single-list formats and a maintained no-ban-list ladder ([a2e4dda](https://github.com/diangogav/EDOpro-server-ts/commit/a2e4ddaccb4fb05edadfc7f6b72b11ac059be803))
* **rating:** add elo-rating persistence plugin ([#349](https://github.com/diangogav/EDOpro-server-ts/issues/349)) ([074f18b](https://github.com/diangogav/EDOpro-server-ts/commit/074f18b0013696af525bd3b67cc317cede99de77))
* **rating:** add pure Elo domain math ([#348](https://github.com/diangogav/EDOpro-server-ts/issues/348)) ([b1328e8](https://github.com/diangogav/EDOpro-server-ts/commit/b1328e8e928180bec14c133a139644cad7cdcc72))
* **rating:** announce ratings over chat at match start and end ([#351](https://github.com/diangogav/EDOpro-server-ts/issues/351)) ([ccb409b](https://github.com/diangogav/EDOpro-server-ts/commit/ccb409b080d28a40d342464d606f5e5d0a4a8df5))
* **rating:** announce the rating players keep ([23e91cf](https://github.com/diangogav/EDOpro-server-ts/commit/23e91cfab33503802d03cb385d44351d61294cb9))
* **rating:** announce the rating players keep ([6622728](https://github.com/diangogav/EDOpro-server-ts/commit/6622728ecc655f521fec1c8eaac39f40b1c07682))
* **rating:** shared eligibility gate, unlocked read and chat announcement format ([#352](https://github.com/diangogav/EDOpro-server-ts/issues/352)) ([ff45b81](https://github.com/diangogav/EDOpro-server-ts/commit/ff45b81d8e1cfb0a735eef55dc8cc250f452d6b7))
* **rating:** use target-less ON CONFLICT and cycle 0 for applied rows ([77223d8](https://github.com/diangogav/EDOpro-server-ts/commit/77223d819a1539fa85cf1290c0963712556d09d4))
* **rating:** use target-less ON CONFLICT and cycle 0 for applied rows ([40213f9](https://github.com/diangogav/EDOpro-server-ts/commit/40213f9c4b2582bd767b32d7049b31419e0d11c3))
* **rating:** widen the server-side history kind union to reinstatement ([5193b79](https://github.com/diangogav/EDOpro-server-ts/commit/5193b793428733814cfddfce8a9b1f5205619397))
* **rating:** widen the server-side history kind union to reinstatement ([cd4a3af](https://github.com/diangogav/EDOpro-server-ts/commit/cd4a3af468ea27bbd123b2f8b3a28b5d85bd4d9b))
* **room:** accept a surrender between duels ([325ffef](https://github.com/diangogav/EDOpro-server-ts/commit/325ffef93a5d36b7f716a52967de8532c3e11662))
* **room:** match lifecycle hooks with bounded announce capability ([#350](https://github.com/diangogav/EDOpro-server-ts/issues/350)) ([06e6057](https://github.com/diangogav/EDOpro-server-ts/commit/06e60575f040423a7209ee41f9c29c176930315f))
* **room:** settle a match abandoned between duels ([1baa53d](https://github.com/diangogav/EDOpro-server-ts/commit/1baa53d2c0b60db0440715a4a8a68381c99813b7))
* **room:** settle a match abandoned between duels after a grace window ([63a105c](https://github.com/diangogav/EDOpro-server-ts/commit/63a105cdd512d7c45cbf18d48ff2eb4f31796839))
* **rush:** enable Rush Duel as a playable format ([#340](https://github.com/diangogav/EDOpro-server-ts/issues/340)) ([2de5a8a](https://github.com/diangogav/EDOpro-server-ts/commit/2de5a8ad77408f966a4ca5c975800286c702d14a))
* **socket-server:** extract shared YGOPro connection handler ([#378](https://github.com/diangogav/EDOpro-server-ts/issues/378)) ([3e259ee](https://github.com/diangogav/EDOpro-server-ts/commit/3e259ee8a3463f41877737fbd2b20082c23aac04))
* **ygopro-matchmaking:** add AUTH authentication use case ([#385](https://github.com/diangogav/EDOpro-server-ts/issues/385)) ([d4b6f8e](https://github.com/diangogav/EDOpro-server-ts/commit/d4b6f8ee418052704e68a68945b4085071dc5f50))
* **ygopro-matchmaking:** add ENTER and CANCEL matchmaking use cases ([#386](https://github.com/diangogav/EDOpro-server-ts/issues/386)) ([ae1bd1d](https://github.com/diangogav/EDOpro-server-ts/commit/ae1bd1dd9f5c4b4812de9abeca959f03fb5e94f4))
* **ygopro-matchmaking:** add matchmaking pool aggregate with match and ban ports ([#383](https://github.com/diangogav/EDOpro-server-ts/issues/383)) ([caddc67](https://github.com/diangogav/EDOpro-server-ts/commit/caddc677bfe9abba4400492aab09cc9fbf8773de))
* **ygopro-matchmaking:** add MatchmakingConnectionHandler ([#387](https://github.com/diangogav/EDOpro-server-ts/issues/387)) ([e5594b8](https://github.com/diangogav/EDOpro-server-ts/commit/e5594b8031357ab7db66fccb7ec85ceb8c8ed2e3))
* **ygopro-matchmaking:** add pairing policy port with FIFO and bot fallback ([#382](https://github.com/diangogav/EDOpro-server-ts/issues/382)) ([47f3cc0](https://github.com/diangogav/EDOpro-server-ts/commit/47f3cc0c5177774e6be8afccd7bffbaffd87b9da))
* **ygopro-matchmaking:** add per-connection Session domain class ([#380](https://github.com/diangogav/EDOpro-server-ts/issues/380)) ([378e951](https://github.com/diangogav/EDOpro-server-ts/commit/378e951cab6295655585021988b2e042703d8444))
* **ygopro-matchmaking:** add PollParticipantChannel for the HTTP poll leg ([#390](https://github.com/diangogav/EDOpro-server-ts/issues/390)) ([a230335](https://github.com/diangogav/EDOpro-server-ts/commit/a2303356bb471bbfc1a4a7ebb5d81631c062838d))
* **ygopro-matchmaking:** add pool store port and pool domain entities ([#381](https://github.com/diangogav/EDOpro-server-ts/issues/381)) ([b483ada](https://github.com/diangogav/EDOpro-server-ts/commit/b483ada14d7d0ac197a9f99fc30e03ab76ad7c65))
* **ygopro-matchmaking:** add ProvisionMatchRoom to seat a formed match ([#389](https://github.com/diangogav/EDOpro-server-ts/issues/389)) ([c8175eb](https://github.com/diangogav/EDOpro-server-ts/commit/c8175eb30c07945aea90aa3d316eed544e633688))
* **ygopro-matchmaking:** compose socket-native matchmaking into the ygopro servers ([#392](https://github.com/diangogav/EDOpro-server-ts/issues/392)) ([51c9380](https://github.com/diangogav/EDOpro-server-ts/commit/51c93804cdada86e356fb0dd0f7d71a970613783))
* **ygopro-matchmaking:** dispatch matchmaking opcodes and add socket participant channel ([#384](https://github.com/diangogav/EDOpro-server-ts/issues/384)) ([928b151](https://github.com/diangogav/EDOpro-server-ts/commit/928b1517bf3f42101144176fc1ff7bfaff05ed8f))
* **ygopro-matchmaking:** rebuild MatchmakingQueue as a pool facade ([#391](https://github.com/diangogav/EDOpro-server-ts/issues/391)) ([a92b58a](https://github.com/diangogav/EDOpro-server-ts/commit/a92b58a6177e89ba54ef7799a87f16ba8131590b))
* **ygopro-room:** add MATCH_ADMIT admission entry and room id generator port ([#388](https://github.com/diangogav/EDOpro-server-ts/issues/388)) ([2f257b1](https://github.com/diangogav/EDOpro-server-ts/commit/2f257b1e172544946214f736e75c66c39bf8f159))


### Bug Fixes

* **core:** update ocgcore to allow spsummon from facedown removed ([39e1951](https://github.com/diangogav/EDOpro-server-ts/commit/39e19511cd79aaa21c5e1d11cbb7270eab2d4781))
* **core:** update ocgcore to allow spsummon from facedown removed ([0383e2f](https://github.com/diangogav/EDOpro-server-ts/commit/0383e2f2d8f339044ba51e70cc8dee21cb0c0d0e))
* **docker:** build the resources and core stages on bookworm ([a2ef932](https://github.com/diangogav/EDOpro-server-ts/commit/a2ef932925b69e21fb3846e8478d280d4de64af4))
* **docker:** build the resources and core stages on bookworm ([55d0b56](https://github.com/diangogav/EDOpro-server-ts/commit/55d0b566a6f5b17e1849d399be93624efe5bf06d))
* **docker:** build the server stage on bookworm as well ([cf67913](https://github.com/diangogav/EDOpro-server-ts/commit/cf679137f162ca64a9f2df3fedb50f2b18bd6ccf))
* **points-ledger:** fan out achievement points to group ranks in reconciliation ([06a925f](https://github.com/diangogav/EDOpro-server-ts/commit/06a925f559b74a31ca5dcddd1c2c5eb5a4963956))
* **points-ledger:** fan out achievement points to group ranks in reconciliation ([484467f](https://github.com/diangogav/EDOpro-server-ts/commit/484467fdf73e76cbf43fe8c732354321e21f377c))
* **points-ledger:** flag player_stats rows without ledger entries in reconciliation ([f8ced10](https://github.com/diangogav/EDOpro-server-ts/commit/f8ced10e9ff17212794d24e5058e531ea228bade))
* **points-ledger:** skip and report backfill rows of hard-deleted users ([ce7bc04](https://github.com/diangogav/EDOpro-server-ts/commit/ce7bc04e706a345146e67dd77ea30fe153a68852))
* **points-ledger:** skip match rows of hard-deleted users in the backfill ([b948b43](https://github.com/diangogav/EDOpro-server-ts/commit/b948b439e60ed2b1a4135d1311912742f246e20a))
* **rank:** keep the no-ban-list ladder up to date ([2c8ce09](https://github.com/diangogav/EDOpro-server-ts/commit/2c8ce09696f26f6f123458f4ab13f4b3fcd39312))
* **rating:** make a lopsided duel cost something, and never go negative ([41c762d](https://github.com/diangogav/EDOpro-server-ts/commit/41c762da6ea5ade8fb44314655a8112ccbf526d5))
* **rating:** make a lopsided duel cost something, and never go negative ([979acfe](https://github.com/diangogav/EDOpro-server-ts/commit/979acfe792cdcdb07413676d3920d77ac8e94b67))
* **rating:** write a history row per ladder ([7317c50](https://github.com/diangogav/EDOpro-server-ts/commit/7317c50c1a5f1aeab3ad1c5e340b1ebb23539ee2))
* **rating:** write a history row per ladder ([10ffa9e](https://github.com/diangogav/EDOpro-server-ts/commit/10ffa9e651176867bd1de5568e75ba31e4c0bef0))
* **room:** announce the win when the side-deck timer runs out ([7f6f3c7](https://github.com/diangogav/EDOpro-server-ts/commit/7f6f3c74aea9e3cf321e3f7ba19ca28254750991))
* **room:** bind mid-duel reconnect to account identity and rate-limit joins ([#345](https://github.com/diangogav/EDOpro-server-ts/issues/345)) ([c64eade](https://github.com/diangogav/EDOpro-server-ts/commit/c64eade1c2b766ef09b2e99aa1cbc89ca1351648))
* **room:** close duel sockets after the replay flushes ([6d61cbf](https://github.com/diangogav/EDOpro-server-ts/commit/6d61cbf9c3042453fa169fce41014541c48e0639))
* **room:** close duel sockets after the replay flushes ([fe7c275](https://github.com/diangogav/EDOpro-server-ts/commit/fe7c27594896be0570ed5cd57128ffc1da9e006d))
* **room:** harden the abandon flow against failures and stray events ([48e76f3](https://github.com/diangogav/EDOpro-server-ts/commit/48e76f3dfdd360b399f0450836bfba1575715f08))
* **room:** never let a stale abandon timer settle a live duel ([891018e](https://github.com/diangogav/EDOpro-server-ts/commit/891018ef6b58bc1019f866cb8ecd528884480176))
* **ygopro:** award the match when a player abandons side decking ([32a3a6c](https://github.com/diangogav/EDOpro-server-ts/commit/32a3a6c46e067724dc44971c17235da7b5bb5569))
* **ygopro:** award the match when a player abandons side decking ([e6546a8](https://github.com/diangogav/EDOpro-server-ts/commit/e6546a80636ca36329c66884e6596815831c2261))
* **ygopro:** send the room-creation notice on the ygopro pipeline ([#354](https://github.com/diangogav/EDOpro-server-ts/issues/354)) ([b8db63c](https://github.com/diangogav/EDOpro-server-ts/commit/b8db63c26c809096d6a6db8f7c28e25e19f0876b))


### Performance Improvements

* **points-ledger:** batch backfill ledger inserts into multi-row statements ([de82243](https://github.com/diangogav/EDOpro-server-ts/commit/de822436a37349df964c035a5dba94673e3a5149))
* **points-ledger:** batch backfill ledger inserts into multi-row statements ([fb32028](https://github.com/diangogav/EDOpro-server-ts/commit/fb320285c47e70ee1e0bc02fee8c431701de7611))

## [2.16.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.15.0...v2.16.0) (2026-08-25)


### Features

* **plugins:** bridge duel events to plugins via bounded per-room queues (duel-events 3/4) ([#332](https://github.com/diangogav/EDOpro-server-ts/issues/332)) ([55db87e](https://github.com/diangogav/EDOpro-server-ts/commit/55db87e04b2860c150658e524fa689a253ddd7de))
* **plugins:** wire ygopro duel events and ship the first consumer plugin (duel-events 4/4) ([#333](https://github.com/diangogav/EDOpro-server-ts/issues/333)) ([94b770c](https://github.com/diangogav/EDOpro-server-ts/commit/94b770c2fd0a7d0fe80e871b09f2850f3ac6b6e3))
* **room:** add shared duel-event vocabulary and wire decoders (duel-events 1/4) ([#329](https://github.com/diangogav/EDOpro-server-ts/issues/329)) ([3502cc7](https://github.com/diangogav/EDOpro-server-ts/commit/3502cc7ce39d1e672a70a099bdb54a635ef73e97))
* **room:** carry real match identity in GAME_OVER and persist real duelIds ([#335](https://github.com/diangogav/EDOpro-server-ts/issues/335)) ([429045b](https://github.com/diangogav/EDOpro-server-ts/commit/429045bee7fcabf31022c28ff57afa408b42f35a))
* **room:** dispatch duel events to synchronous internal subscribers (duel-events 2/4) ([#331](https://github.com/diangogav/EDOpro-server-ts/issues/331)) ([8d5dd40](https://github.com/diangogav/EDOpro-server-ts/commit/8d5dd404da56997c506a6bb81199d5bb59460b00))
* **room:** give every duel a stable uuid identity carried by duel events ([#334](https://github.com/diangogav/EDOpro-server-ts/issues/334)) ([e7ce15a](https://github.com/diangogav/EDOpro-server-ts/commit/e7ce15ac61ed6306f471ae87fb5cba7da29c206e))
* **stats:** persist duel resumes under their real duelId and unranked matches under their matchId ([#336](https://github.com/diangogav/EDOpro-server-ts/issues/336)) ([c1d8b14](https://github.com/diangogav/EDOpro-server-ts/commit/c1d8b149fa2556cf0027af321d5676399e7800fc))


### Bug Fixes

* **room:** stop ygopro duel events from applying LP and turn mutations twice ([#339](https://github.com/diangogav/EDOpro-server-ts/issues/339)) ([f5363e6](https://github.com/diangogav/EDOpro-server-ts/commit/f5363e6682d301cadcc5145c0179ca8b8c456737))

## [2.15.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.14.0...v2.15.0) (2026-08-25)


### Features

* **event-bus:** harden EventBus and unhardwire GAME_OVER subscribers (plugin-system 1/4) ([#323](https://github.com/diangogav/EDOpro-server-ts/issues/323)) ([262f340](https://github.com/diangogav/EDOpro-server-ts/commit/262f340a52b8675d89becd4c05ff4e7852d1ed11))
* **matchmaking:** add edison to the ranked queue ([#322](https://github.com/diangogav/EDOpro-server-ts/issues/322)) ([447d93d](https://github.com/diangogav/EDOpro-server-ts/commit/447d93df48d976b02a6676af2cde54b40c332e64))
* **plugin:** add ServerPlugin contract and bootstrapPlugins loader (plugin-system 2/4) ([#324](https://github.com/diangogav/EDOpro-server-ts/issues/324)) ([8f351f1](https://github.com/diangogav/EDOpro-server-ts/commit/8f351f1f5d96d497d0d18811e6bf055b7e9a1d88))
* **plugins:** activate plugin loader, unranked-match plugin, private whitelist (plugin-system 4/4) ([#328](https://github.com/diangogav/EDOpro-server-ts/issues/328)) ([9627842](https://github.com/diangogav/EDOpro-server-ts/commit/9627842cbda9fd477ebb92972fb0900496ee1985))
* **room:** join-command overhaul — pairing joins, room identity, edison bots ([#319](https://github.com/diangogav/EDOpro-server-ts/issues/319)) ([46e353c](https://github.com/diangogav/EDOpro-server-ts/commit/46e353c588f6a4e3bcab64447ebfc6945e6cdfd8))


### Bug Fixes

* **ban-list:** announce whitelist lists with the hash ygopro clients compute ([#321](https://github.com/diangogav/EDOpro-server-ts/issues/321)) ([6e7baf2](https://github.com/diangogav/EDOpro-server-ts/commit/6e7baf2cc73876d7b02b62a637fa3b9ed09741a0))
* **room:** send ygopro-encoded rejection frames on failed joins ([#327](https://github.com/diangogav/EDOpro-server-ts/issues/327)) ([22b8bf0](https://github.com/diangogav/EDOpro-server-ts/commit/22b8bf0f8337f0ccdf5157a024a469c5f5dfee49))

## [2.14.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.13.2...v2.14.0) (2026-08-05)


### Features

* **admission:** add pure admission domain + credential resolver ([#269](https://github.com/diangogav/EDOpro-server-ts/issues/269)) ([e64e2c0](https://github.com/diangogav/EDOpro-server-ts/commit/e64e2c08144cc7a9ee2a0301f8ece89990048f70))
* **admission:** close spectator-&gt;player escalation ([#272](https://github.com/diangogav/EDOpro-server-ts/issues/272)) ([c31cd17](https://github.com/diangogav/EDOpro-server-ts/commit/c31cd170d4a847332fbdb5eb46285a5510f382b0))
* **admission:** determine room league + AdmitToRoom use case ([#270](https://github.com/diangogav/EDOpro-server-ts/issues/270)) ([b549c59](https://github.com/diangogav/EDOpro-server-ts/commit/b549c59af0bc244549501a863f2687e3a1f8a78e))
* **admission:** let verified players sit in External rooms (one-way cross-league) ([#277](https://github.com/diangogav/EDOpro-server-ts/issues/277)) ([b9dc5a2](https://github.com/diangogav/EDOpro-server-ts/commit/b9dc5a27a9c2df568daedd39de5b48ff31fd7bd0))
* **admission:** tell PIN users their credentials are invalid on rejection ([#279](https://github.com/diangogav/EDOpro-server-ts/issues/279)) ([2477327](https://github.com/diangogav/EDOpro-server-ts/commit/24773271412f254d25996acb4de0b10d6d881266))
* **admission:** wire AdmitToRoom into the join flow ([#271](https://github.com/diangogav/EDOpro-server-ts/issues/271)) ([d425ad9](https://github.com/diangogav/EDOpro-server-ts/commit/d425ad9780d3598c5dd177195bb458e060e73fab))
* **bootstrap:** hot-reload ban lists without a server restart ([#306](https://github.com/diangogav/EDOpro-server-ts/issues/306)) ([816f305](https://github.com/diangogav/EDOpro-server-ts/commit/816f30513e2420be825cd138c8da0ae3038d2dd6))
* **botlist:** add Yugi to the botlist example configuration ([afb8b1b](https://github.com/diangogav/EDOpro-server-ts/commit/afb8b1b8e810496b06c763fd3e63742b86496bdd))
* **card:** refresh the inspection index on a TTL ([#295](https://github.com/diangogav/EDOpro-server-ts/issues/295)) ([#299](https://github.com/diangogav/EDOpro-server-ts/issues/299)) ([a2dc475](https://github.com/diangogav/EDOpro-server-ts/commit/a2dc475169c7b452156437f456a14c3d63df8ec6))
* **disconnect:** implement hasNoConnectedPlayers check and refactor cleanup logic ([c5357a8](https://github.com/diangogav/EDOpro-server-ts/commit/c5357a8c3943f4068fdf922c2fe547961184f31d))
* **edison:** MR1 (2010) format — forked core, pre-errata pool, resource pipeline ([#316](https://github.com/diangogav/EDOpro-server-ts/issues/316)) ([83e8cd5](https://github.com/diangogav/EDOpro-server-ts/commit/83e8cd5a73e0129a41a77731daca752c63bf04b0))
* **emotes:** relay a dedicated emote opcode to the room ([#313](https://github.com/diangogav/EDOpro-server-ts/issues/313)) ([8a2a430](https://github.com/diangogav/EDOpro-server-ts/commit/8a2a43050d623536b5ac64269a003ec7e093e0cd))
* **genesys:** add new cards and adjust points for existing cards ([c1d7cb6](https://github.com/diangogav/EDOpro-server-ts/commit/c1d7cb6c0d03e1b05b6585c117ff8430c0ffc21e))
* **genesys:** add new cards with unique codes and point values ([b7abb6f](https://github.com/diangogav/EDOpro-server-ts/commit/b7abb6ffaa2c4d8b5d049325ac8f55fdffd8312c))
* **genesys:** move point list to lflist.conf, validate on both paths ([#303](https://github.com/diangogav/EDOpro-server-ts/issues/303)) ([b3b51e5](https://github.com/diangogav/EDOpro-server-ts/commit/b3b51e5bc8ac99bf1c8ae4bc0fdbcbe748c0c2f3))
* **genesys:** show point list with card costs in inspect view ([2385260](https://github.com/diangogav/EDOpro-server-ts/commit/2385260d7a2ca0251c04ab98c64584f4bb04658e))
* hot-reload the EDOPro card DB via atomic datasource swap ([#297](https://github.com/diangogav/EDOpro-server-ts/issues/297)) ([050ae58](https://github.com/diangogav/EDOpro-server-ts/commit/050ae582e9270aa740fd348a06621514fdaf6449))
* **lobby:** expose room league in the lobby DTO and broadcast ([#274](https://github.com/diangogav/EDOpro-server-ts/issues/274)) ([6cb347c](https://github.com/diangogav/EDOpro-server-ts/commit/6cb347c9d989dddcf4f2fc99f3c3dd0e2b651ab5))
* **matchmaking:** auto-pairing queue with ranked + windbot fallback ([#308](https://github.com/diangogav/EDOpro-server-ts/issues/308)) ([e2054d1](https://github.com/diangogav/EDOpro-server-ts/commit/e2054d15bb9ae0b474751f499574d28f193ed1f8))
* **matchmaking:** multi-format queue with per-format bot roster (tcg, jtp) ([#309](https://github.com/diangogav/EDOpro-server-ts/issues/309)) ([3afaec3](https://github.com/diangogav/EDOpro-server-ts/commit/3afaec3f92a20ac898fe3d54de720881f63e2c81))
* **matchmaking:** open the ranked TCG room pool via the tt token ([#311](https://github.com/diangogav/EDOpro-server-ts/issues/311)) ([4f706da](https://github.com/diangogav/EDOpro-server-ts/commit/4f706da2e006aa88b0bcf7022ef21506c6d224b8))
* **matchmaking:** ranked human pairs play best-of-3 matches ([#314](https://github.com/diangogav/EDOpro-server-ts/issues/314)) ([200aec0](https://github.com/diangogav/EDOpro-server-ts/commit/200aec0be2123b5b0c3d81cca241a1d5910fde8e))
* public card & banlist inspection page ([#294](https://github.com/diangogav/EDOpro-server-ts/issues/294)) ([29809f1](https://github.com/diangogav/EDOpro-server-ts/commit/29809f145301e442d599c646859774168948f88c))
* **ranked-join:** add RankedUserResolver for ticket-first credential resolution ([729e105](https://github.com/diangogav/EDOpro-server-ts/commit/729e105aab8282c1213f575a23bbaebfdae9f222))
* **ranked:** add RankedUserResolver with ticket-first identity resolution ([#255](https://github.com/diangogav/EDOpro-server-ts/issues/255)) ([729e105](https://github.com/diangogav/EDOpro-server-ts/commit/729e105aab8282c1213f575a23bbaebfdae9f222))
* **ranked:** wire ticket-authenticated ranked join end-to-end ([#256](https://github.com/diangogav/EDOpro-server-ts/issues/256)) ([9f3e038](https://github.com/diangogav/EDOpro-server-ts/commit/9f3e0385a0be3b67fab9d05ad8da634ab18c7db8))
* **reconnect:** add reusable token reconnection layer in shared ([01bf460](https://github.com/diangogav/EDOpro-server-ts/commit/01bf460fb27a191983d6927ec792c9e92be28ada))
* **reconnect:** harden mid-duel reconnect against identity hijack ([#273](https://github.com/diangogav/EDOpro-server-ts/issues/273)) ([dba5549](https://github.com/diangogav/EDOpro-server-ts/commit/dba554971c9d75ec471cbc9267e8d1b06596e715))
* **replay:** add STOC_EVRP_EXPORT 0xF0, EvrpSerializer, and omniscient broadcast ([#267](https://github.com/diangogav/EDOpro-server-ts/issues/267)) ([95369ac](https://github.com/diangogav/EDOpro-server-ts/commit/95369ac5577bf114e3fce50969e3ad5481501fd6))
* **resources:** declarative manifest-driven cdb/banlist sources + ygopro pool derivation ([#305](https://github.com/diangogav/EDOpro-server-ts/issues/305)) ([aa7c96b](https://github.com/diangogav/EDOpro-server-ts/commit/aa7c96bd46b76f03a051fdf410feb2b03209644d))
* **room:** support casual token and expose ranked flag in room list ([cba2f95](https://github.com/diangogav/EDOpro-server-ts/commit/cba2f95d2447047abb32c42e9db2738ace9105d8))
* **rule-mappings:** add support for JTP Advanced March 2007 format ([7462eee](https://github.com/diangogav/EDOpro-server-ts/commit/7462eee8bfc9c861df0bca0f7b679eef33e1c7a5))
* runtime-updatable resources (releases/current) with in-container refresh ([#296](https://github.com/diangogav/EDOpro-server-ts/issues/296)) ([afa8110](https://github.com/diangogav/EDOpro-server-ts/commit/afa81107776b7708892cf65d9daf2c146bc1bc68))
* **startup:** structured logs, Redis connection observability and fail-closed consume ([#258](https://github.com/diangogav/EDOpro-server-ts/issues/258)) ([ec1aa86](https://github.com/diangogav/EDOpro-server-ts/commit/ec1aa86a564c649e4518d8ff78db8fddcf5b1145))
* **ticket:** add socket resolvedUserId field and single-use ticket repository ([#253](https://github.com/diangogav/EDOpro-server-ts/issues/253)) ([a2f3f72](https://github.com/diangogav/EDOpro-server-ts/commit/a2f3f7243b7f852cf88dc1a66c353e42a0457877))
* **ticket:** log consume rejections for ranked-auth observability ([#264](https://github.com/diangogav/EDOpro-server-ts/issues/264)) ([ff44e40](https://github.com/diangogav/EDOpro-server-ts/commit/ff44e400d6d12b2b7b7e1a19e92ee91bb8a0f27a))
* **version:** add GET /api/resources/version endpoint ([#307](https://github.com/diangogav/EDOpro-server-ts/issues/307)) ([2fa9923](https://github.com/diangogav/EDOpro-server-ts/commit/2fa9923eb3abd2e7eff6ed8938c7a58dcfc6253e))
* **windbot:** shorten TCG botlist names to fit the join wire budget ([#312](https://github.com/diangogav/EDOpro-server-ts/issues/312)) ([d52dfd7](https://github.com/diangogav/EDOpro-server-ts/commit/d52dfd7408f02e61426edfc08f5f2ad4c7a82a4f))
* **ws:** accept game-ticket via ?ticket= query param on the WS handshake ([#259](https://github.com/diangogav/EDOpro-server-ts/issues/259)) ([7822d6a](https://github.com/diangogav/EDOpro-server-ts/commit/7822d6af195977ec14871463d1247e0212c63fdc))
* **ws:** validate single-use ticket on the WebSocket handshake ([#254](https://github.com/diangogav/EDOpro-server-ts/issues/254)) ([0e6f733](https://github.com/diangogav/EDOpro-server-ts/commit/0e6f7335e4d811e193b1408330a6772f3335936b))
* **ygopro/windbot:** add provider use cases, botlist repository and domain types ([#244](https://github.com/diangogav/EDOpro-server-ts/issues/244)) ([8380879](https://github.com/diangogav/EDOpro-server-ts/commit/83808796118e5f0588b0603e5d8a9297349937ea))
* **ygopro/windbot:** add WindbotTokenStore for bot reverse-connection auth ([#242](https://github.com/diangogav/EDOpro-server-ts/issues/242)) ([ddecdbf](https://github.com/diangogav/EDOpro-server-ts/commit/ddecdbfb9ad202b27369111b6344b8363c58afad))
* **ygopro:** add isInternal flag and deck-check bypass for bot clients ([#243](https://github.com/diangogav/EDOpro-server-ts/issues/243)) ([cce5815](https://github.com/diangogav/EDOpro-server-ts/commit/cce58150be54ec741066d78ab662ad03bed407a9))
* **ygopro:** add ws heartbeat and app-level ping echo ([#290](https://github.com/diangogav/EDOpro-server-ts/issues/290)) ([02de10d](https://github.com/diangogav/EDOpro-server-ts/commit/02de10d33bc85f3282c07afdfeae0005319bec26))
* **ygopro:** support token reconnection across all duel phases ([a90c12f](https://github.com/diangogav/EDOpro-server-ts/commit/a90c12fb16149dab8b876b039dfe58b7e5d2a356))


### Bug Fixes

* **banlist:** source JTP whitelist from evolution-assets ([a8c26c0](https://github.com/diangogav/EDOpro-server-ts/commit/a8c26c0cdb8f7d896f4d455af5e424995d9ac233))
* **card:** disable EDOPro card DB hot-reload crashing the core ([#301](https://github.com/diangogav/EDOpro-server-ts/issues/301)) ([9013963](https://github.com/diangogav/EDOpro-server-ts/commit/9013963d58c2672e2063a8561b17c3293b46aadf))
* **card:** refresh EDOPro card DB in place so the C++ core sees hot-reloads ([#302](https://github.com/diangogav/EDOpro-server-ts/issues/302)) ([224f140](https://github.com/diangogav/EDOpro-server-ts/commit/224f14070683880d3cd477ae2889d2ecf0c01868))
* **chat:** include spectator name in Mercury chat messages ([#262](https://github.com/diangogav/EDOpro-server-ts/issues/262)) ([9dc33e8](https://github.com/diangogav/EDOpro-server-ts/commit/9dc33e811e25ce30fcf6d5b9bbd04ccc5d0222ab))
* **core:** resolve EDOPro scripts under RESOURCES_DIR (resources/current) ([#300](https://github.com/diangogav/EDOpro-server-ts/issues/300)) ([178107e](https://github.com/diangogav/EDOpro-server-ts/commit/178107edc8bb0530ee762c31df69805296429610))
* **deck:** encode deck error code so the client shows the specific error ([#263](https://github.com/diangogav/EDOpro-server-ts/issues/263)) ([41a6e7e](https://github.com/diangogav/EDOpro-server-ts/commit/41a6e7e16bb0cd8e33c02e27dafe8776e8258a18))
* **deps:** bump evolution-types submodule to fix postgres startup crash ([#252](https://github.com/diangogav/EDOpro-server-ts/issues/252)) ([a4d3d1f](https://github.com/diangogav/EDOpro-server-ts/commit/a4d3d1f15b9721c440b975194cc8393e9354eba7))
* **deps:** resolve two moderate npm audit vulnerabilities ([0337add](https://github.com/diangogav/EDOpro-server-ts/commit/0337addef34e5250c2ef91cbf9b3395c380c70d1))
* **emotes:** reject spectator emotes server-side ([#315](https://github.com/diangogav/EDOpro-server-ts/issues/315)) ([7a801b1](https://github.com/diangogav/EDOpro-server-ts/commit/7a801b141d6b03adef0ea6cf01993cdb316a6567))
* **genesys:** copy edopro genesys list as lowercase to overwrite in place ([a720913](https://github.com/diangogav/EDOpro-server-ts/commit/a720913390df0ff2856ed9131a28ab782eb726ce))
* **join:** close socket on join rejections that send a message ([#261](https://github.com/diangogav/EDOpro-server-ts/issues/261)) ([77aae5d](https://github.com/diangogav/EDOpro-server-ts/commit/77aae5da68ba22228a073f19d59136de8975dd6e))
* **join:** route blank join password to a default room instead of AI ([#278](https://github.com/diangogav/EDOpro-server-ts/issues/278)) ([d708d2b](https://github.com/diangogav/EDOpro-server-ts/commit/d708d2be9c8eb1aceffee7fab14f8ba3d3239dcd))
* **join:** send ranked-reject JOINERROR with the ygopro serializer ([#265](https://github.com/diangogav/EDOpro-server-ts/issues/265)) ([3e2a083](https://github.com/diangogav/EDOpro-server-ts/commit/3e2a0836106467bb16577d9c953c92043471ff20))
* **matchmaking:** abort incomplete room reservations ([#310](https://github.com/diangogav/EDOpro-server-ts/issues/310)) ([7850081](https://github.com/diangogav/EDOpro-server-ts/commit/785008157110519c811e2add7c2f7616f348b41b))
* **ranked:** require room password on ticket-authenticated joins ([#260](https://github.com/diangogav/EDOpro-server-ts/issues/260)) ([61d4f8f](https://github.com/diangogav/EDOpro-server-ts/commit/61d4f8f51ca4a679686c72fe70285de7634da237))
* **ranking:** key rank by banlist name to unify formats across paths ([#318](https://github.com/diangogav/EDOpro-server-ts/issues/318)) ([21f8177](https://github.com/diangogav/EDOpro-server-ts/commit/21f81774c90932d7c4f8ab43c106e19597c31b31))
* **reconnect:** allow ranked by-name reconnect over half-open sockets ([#291](https://github.com/diangogav/EDOpro-server-ts/issues/291)) ([c8f82ff](https://github.com/diangogav/EDOpro-server-ts/commit/c8f82ff3117733db3d806c3b17cbb9136d8010e3))
* **reconnect:** revoke reconnection tokens on room teardown to stop TokenIndex leak ([#268](https://github.com/diangogav/EDOpro-server-ts/issues/268)) ([b2502b7](https://github.com/diangogav/EDOpro-server-ts/commit/b2502b71cdc4ba24e310cc62159bf2cbbec2419f))
* **setup:** re-clone repository when directory exists without .git ([a730820](https://github.com/diangogav/EDOpro-server-ts/commit/a7308204b4af5658d8b4d5ef3ff564b63fabf90c))
* update permissions for libocgcore.so to executable ([052a050](https://github.com/diangogav/EDOpro-server-ts/commit/052a050d273a41edd1be414f14bfca4e43b21f84))
* update ygopro-scripts repository source in Dockerfile ([f86d185](https://github.com/diangogav/EDOpro-server-ts/commit/f86d185b6a2b4ecf4a3da5ff6e2719ef66a9899a))
* **ygopro:** resolve genesys ban list by alias and reject join when missing ([#304](https://github.com/diangogav/EDOpro-server-ts/issues/304)) ([98d5ff0](https://github.com/diangogav/EDOpro-server-ts/commit/98d5ff0e179dbc22db3be93383d6276cce920dfc))
* **ygopro:** send the banlist hash in STOC_JOIN_GAME, not the in-memory index ([ff34797](https://github.com/diangogav/EDOpro-server-ts/commit/ff347973dfb773c75514514a1ca34864d25b8a22))

## [2.13.2](https://github.com/diangogav/EDOpro-server-ts/compare/v2.13.1...v2.13.2) (2026-05-01)


### ⚠ BREAKING CHANGES

* **ygopro:** rename YGOPRO_EXTRA_DB_FOLDERS env var to YGOPRO_EXTRA_FOLDERS. The "DB" suffix was misleading — these folders hold scripts too, not only card databases. Internal fields renamed accordingly (extraDbFolders -> extraFolders, extraDbPaths -> extraFolderPaths, hasExtraDbPaths -> hasExtraFolderPaths).

### Features

* **api:** add GET /api/rooms endpoint with display-ready DTO ([#236](https://github.com/diangogav/EDOpro-server-ts/issues/236)) ([7194e3f](https://github.com/diangogav/EDOpro-server-ts/commit/7194e3f22472f7ec167d3846709c16ca1fafd074))
* **ygopro:** add WebSocket server for YGOPro clients ([#237](https://github.com/diangogav/EDOpro-server-ts/issues/237)) ([4fc62c2](https://github.com/diangogav/EDOpro-server-ts/commit/4fc62c2136f753954e492e4bdc32cc273d1027e9))


### Bug Fixes

* **ygopro:** broadcast slot change to all clients in movePlayerToAnotherCellUnsafe ([#235](https://github.com/diangogav/EDOpro-server-ts/issues/235)) ([1f663b0](https://github.com/diangogav/EDOpro-server-ts/commit/1f663b0a0cd53e48784c569997e131d4b0284abc))
* **ygopro:** load lua scripts from extra pool folders ([aec1b44](https://github.com/diangogav/EDOpro-server-ts/commit/aec1b44a7685d26833e0a72f740c871d7c6ce605))
* **ygopro:** load lua scripts from extra pool folders in ocgcore ([2ba3d20](https://github.com/diangogav/EDOpro-server-ts/commit/2ba3d208d1102319f65e3bf1cb74893c974d2de2))
* **ygopro:** persist responses in DuelRecord and fix replay hint token format ([#239](https://github.com/diangogav/EDOpro-server-ts/issues/239)) ([e3bbbc0](https://github.com/diangogav/EDOpro-server-ts/commit/e3bbbc0c0f309fe0b8a5e2ff20d809816de76393))
* **ygopro:** reject join with wrong password instead of creating duplicate room ([#238](https://github.com/diangogav/EDOpro-server-ts/issues/238)) ([5c875cf](https://github.com/diangogav/EDOpro-server-ts/commit/5c875cfd7f0220f8dca4146b8b19e5cee79846b0))
* **ygopro:** sort players by position before mapping decks to ocgcore ([#234](https://github.com/diangogav/EDOpro-server-ts/issues/234)) ([c986893](https://github.com/diangogav/EDOpro-server-ts/commit/c98689302ef5a4e28248906d9d2c80f41ed06c5a))
* **zones:** update MZONE and SZONE query locations for consistency ([bfb9af7](https://github.com/diangogav/EDOpro-server-ts/commit/bfb9af78c125517a840e6c503a10ef86f6109a7a))


### Miscellaneous Chores

* release as 2.13.2 ([85c8809](https://github.com/diangogav/EDOpro-server-ts/commit/85c8809d8eca0a1829106c4f38800d3723d5c761))

## [2.13.1](https://github.com/diangogav/EDOpro-server-ts/compare/v2.13.0...v2.13.1) (2026-04-10)


### Bug Fixes

* add getter for edoBanListHash and update banListHash reference in YGOProDuelingState ([#226](https://github.com/diangogav/EDOpro-server-ts/issues/226)) ([f2c6deb](https://github.com/diangogav/EDOpro-server-ts/commit/f2c6deb894f054e541effd5a3f309cb9dc7c89b5))
* allow OCG and TCG cards in pre-release and art room modes ([#230](https://github.com/diangogav/EDOpro-server-ts/issues/230)) ([7c283ec](https://github.com/diangogav/EDOpro-server-ts/commit/7c283ec49cb14210c627f68dc8dcb33acc0655f0))
* apply position swap in tag duel player resolution ([#229](https://github.com/diangogav/EDOpro-server-ts/issues/229)) ([d92bec8](https://github.com/diangogav/EDOpro-server-ts/commit/d92bec8076d61d3a1c3134dcc381f826b6e95ad4))
* normalize banlist names for all date formats ([#231](https://github.com/diangogav/EDOpro-server-ts/issues/231)) ([e94ef1d](https://github.com/diangogav/EDOpro-server-ts/commit/e94ef1d61ad2a7b979f1a3496085da3b6519df7f))
* prevent memory leaks in OCGCore, DuelingState and SideDeckingState ([#227](https://github.com/diangogav/EDOpro-server-ts/issues/227)) ([73476c6](https://github.com/diangogav/EDOpro-server-ts/commit/73476c644249f43ea50f1817285ae1277e5d3c2f))
* remove extra characters appended by mobile client. ([661ea3c](https://github.com/diangogav/EDOpro-server-ts/commit/661ea3c499c664d5a9118e699c0fecc2fabd9969))
* use OcgcoreScriptConstants for zone refresh location matching ([#228](https://github.com/diangogav/EDOpro-server-ts/issues/228)) ([4be2649](https://github.com/diangogav/EDOpro-server-ts/commit/4be26495a709b49a96649b95e60ab48859ee1e06))

## [2.13.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.12.0...v2.13.0) (2026-04-03)


### Features

* add new cards and update points in genesys.json ([54afff1](https://github.com/diangogav/EDOpro-server-ts/commit/54afff1450984ebfcc2c0a873c620530a275019b))
* add new cards and update points in genesys.json ([0242b13](https://github.com/diangogav/EDOpro-server-ts/commit/0242b13f2c556951b579bf13c81508e7b316c747))
* **genesys:** add new cards and adjust points for existing entries ([c9810eb](https://github.com/diangogav/EDOpro-server-ts/commit/c9810ebd73592b423c6fab653d40b8d99f2f8d7c))
* harden Node↔C++ IPC flow (backpressure queue, frame draining, safer core IO) ([#220](https://github.com/diangogav/EDOpro-server-ts/issues/220)) ([c307e23](https://github.com/diangogav/EDOpro-server-ts/commit/c307e231be3576ddb846d3b5d852c98110315720))
* implement game_id logic for statistics module ([a731260](https://github.com/diangogav/EDOpro-server-ts/commit/a73126005348b85ee95699d5af1ea8a1a04961dd))
* implement simplified saving of unranked matches and duels ([#219](https://github.com/diangogav/EDOpro-server-ts/issues/219)) ([ad8bbab](https://github.com/diangogav/EDOpro-server-ts/commit/ad8bbabb51f68bc28350d6dc1099cf1b9fd11641))
* instrument Node↔C++ IPC metrics in EDOPro and add reproducible performance benchmarks ([b535617](https://github.com/diangogav/EDOpro-server-ts/commit/b5356172f7e69e07954cf6b02190fc327626ec5d))
* integrate YGOPro OCGCore WASM engine with complete duel flow ([b1041a6](https://github.com/diangogav/EDOpro-server-ts/commit/b1041a61fc3110734f2c6c080ce7aa307b77e7eb))
* **security:** implement configurable CORS allowed origins ([c0a260c](https://github.com/diangogav/EDOpro-server-ts/commit/c0a260c24f3c8e2940093ee470950567ab2444d4))
* **security:** implement input validation schemas with Zod for HTTP controllers ([e887541](https://github.com/diangogav/EDOpro-server-ts/commit/e887541b9edd012d515e00145e3b0c667e518232))
* **web:** add WebSocket support and CORS middleware for hybrid crossplay ([3a158dc](https://github.com/diangogav/EDOpro-server-ts/commit/3a158dce93405ddddffb2adfb700b9730448e0d1))


### Bug Fixes

* command match m ([#216](https://github.com/diangogav/EDOpro-server-ts/issues/216)) ([8e09840](https://github.com/diangogav/EDOpro-server-ts/commit/8e098404f7703d1d55229655529f476a5c3319d9))
* prevent match scores from incrementing on a draw and add tests for duel winner logic ([10551e3](https://github.com/diangogav/EDOpro-server-ts/commit/10551e3c0e8a883fffd8d44e379e8ed339e10ec0))
* **reconnection:** deep fix of reconnection logic across server and core ([6d2ca3e](https://github.com/diangogav/EDOpro-server-ts/commit/6d2ca3eaae6fdc6021e4348a309f67bd10889597))
* **room:** ensure match cleanup, side-deck validation, and spectator-triggered room destruction ([56d44a3](https://github.com/diangogav/EDOpro-server-ts/commit/56d44a3dc1b0d9b5254dd622ed797c94a1093d31))
* **security:** migrate to async bcrypt and timing-safe comparison ([16e3d37](https://github.com/diangogav/EDOpro-server-ts/commit/16e3d3737d7616db2c7ed28f503a283d4eeb333b))
* **security:** use cryptographically secure random integers for IDs and passwords ([3d828e0](https://github.com/diangogav/EDOpro-server-ts/commit/3d828e0183e29a20ad7324be3ce5eee25451e77c))
* **server:** include remaining reconnection infrastructure and tests ([aa37449](https://github.com/diangogav/EDOpro-server-ts/commit/aa3744910e468d3f78017411d2a71bdd6501b0cf))
* **socket:** ensure rooms are deleted by tracking connection state accurately ([147e3c3](https://github.com/diangogav/EDOpro-server-ts/commit/147e3c333828e5991021e6cfe7a88974f97e6217))
* **test:** update mocks to include destroy and validate methods ([641be28](https://github.com/diangogav/EDOpro-server-ts/commit/641be28cbd4cba1ff194a9c99f7e2933be9819b0))


### Performance Improvements

* optimize banlist loader with async file reading ([800d777](https://github.com/diangogav/EDOpro-server-ts/commit/800d777caf82c822f0a92747ea030ad45cddf89b))

## [2.12.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.11.0...v2.12.0) (2026-01-26)


### Features

* add production Docker Compose file ([a10c27f](https://github.com/diangogav/EDOpro-server-ts/commit/a10c27fd0c25b81aea3cbe81d18ba0390bbe4641))
* update JSON message processor to use 4-byte size headers ([c05a11b](https://github.com/diangogav/EDOpro-server-ts/commit/c05a11b7f628f1d35d1a1e0a2f502312e532fbd3))


### Bug Fixes

* get banlist for websocket in mercury ([b7785ef](https://github.com/diangogav/EDOpro-server-ts/commit/b7785efd682d514f00782142744debcb35b836fe))
* handle large messages in JSONMessageProcessor by using 4-byte size header ([bae67f1](https://github.com/diangogav/EDOpro-server-ts/commit/bae67f1207e6df2e4fc7251f3dd52f98f12c5cbe))
* json message procesor comparison ([5cead59](https://github.com/diangogav/EDOpro-server-ts/commit/5cead5908f647b2575fccfc1aeb289714d1d6981))
* mercury message handler ([4d81811](https://github.com/diangogav/EDOpro-server-ts/commit/4d818110a986af9b56638502249dad9cc8ec33d0))
* read correct field size length in JSONMessageProcessor ([9ab803a](https://github.com/diangogav/EDOpro-server-ts/commit/9ab803a9591a1f76c1e8108d0a71ff269c0ca9f0))

## [2.11.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.10.0...v2.11.0) (2026-01-04)


### Features

* notify all players when a new spectator joins the duel ([1c71643](https://github.com/diangogav/EDOpro-server-ts/commit/1c71643fb0a6f9b0aa3f00011c760528193cf894))


### Bug Fixes

* dockerfile conan compilation ([0e2f8e2](https://github.com/diangogav/EDOpro-server-ts/commit/0e2f8e28dbf9436b1f83e59b98c7a465e545a4ff))
* remove unused side getter method from Room class ([8b541b8](https://github.com/diangogav/EDOpro-server-ts/commit/8b541b8a504fb27c9b157f205ce75b7107d6ba9f))
* rename 'id' to 'code' in CardInfo interface for clarity ([28fbae3](https://github.com/diangogav/EDOpro-server-ts/commit/28fbae3572d2cd2f427acc90329d815c6d4520f4))
* update log message to include exclamation mark for emphasis ([e2aa0b8](https://github.com/diangogav/EDOpro-server-ts/commit/e2aa0b82bb0469431db105f879771f48e5bea68f))
* update points value for 'Change of Heart' in genesys.json ([828ee46](https://github.com/diangogav/EDOpro-server-ts/commit/828ee46509df574f1a59df3fc3e68fc8cbc99fb2))
* user node at dockerfile ([22724f3](https://github.com/diangogav/EDOpro-server-ts/commit/22724f332e48b1b338711e5ea05c5aaaf6e87801))

## [2.10.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.9.0...v2.10.0) (2025-11-13)


### Features

* added genesys  to edopro ([#192](https://github.com/diangogav/EDOpro-server-ts/issues/192)) ([a1503f3](https://github.com/diangogav/EDOpro-server-ts/commit/a1503f373d8ad1be392d469927905ca39a0ebc17))
* added message emitter logs ([#204](https://github.com/diangogav/EDOpro-server-ts/issues/204)) ([1d58692](https://github.com/diangogav/EDOpro-server-ts/commit/1d58692aee275cecd3fa61260c03a45a4ba0d991))
* configure server ports using environment variables ([1b6d1a7](https://github.com/diangogav/EDOpro-server-ts/commit/1b6d1a77989df010e946f2f4c6a9867750b4c3ca))
* **duel:** add support for MSG_SPSUMMONING in message handling ([28d9601](https://github.com/diangogav/EDOpro-server-ts/commit/28d96014565c4177623b258153ade2a6c3a2949b))


### Bug Fixes

* **build:** :building_construction: remove pretty-transport file by errors in docker execution ([#202](https://github.com/diangogav/EDOpro-server-ts/issues/202)) ([474d808](https://github.com/diangogav/EDOpro-server-ts/commit/474d808a0ec5d33c7968f6ad1fabe8b76a100a8e))
* correct spacing in banlist mappings in Dockerfile ([a68923f](https://github.com/diangogav/EDOpro-server-ts/commit/a68923f5a87c9cbd0c370320dccd0bb9cd94480b))
* mercury goat command collision with genesys command ([#198](https://github.com/diangogav/EDOpro-server-ts/issues/198)) ([46e7eb2](https://github.com/diangogav/EDOpro-server-ts/commit/46e7eb2861613f5d20c8c4b96abde25421829e19))
* rename TCP_PORT and MERCURY_TCP_PORT to HOST_PORT and MERCURY_PORT in .env.example ([e9c1abd](https://github.com/diangogav/EDOpro-server-ts/commit/e9c1abd236c810472b04d66eb544fb2c9e88c235))
* rule mappings mode and tm apply , genesys duelRule 5([#195](https://github.com/diangogav/EDOpro-server-ts/issues/195)) ([5799af9](https://github.com/diangogav/EDOpro-server-ts/commit/5799af91d378c9528eaf790708ea8f0654985f67))
* update Dockerfile to copy cards.cdb into alternatives/genesys folder ([260abb2](https://github.com/diangogav/EDOpro-server-ts/commit/260abb266c4f3243e505168b12799ad729d69b79))
* update Dockerfile to copy cards.cdb into alternatives/genesys folder ([#205](https://github.com/diangogav/EDOpro-server-ts/issues/205)) ([74f03de](https://github.com/diangogav/EDOpro-server-ts/commit/74f03dea503847115db5eb7485cbc5108263b538))
* update environment variable name for WebSocket port ([86f0f3f](https://github.com/diangogav/EDOpro-server-ts/commit/86f0f3f975046d5bf3bbe002c1076fa6dfe3206b))

## [2.9.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.8.0...v2.9.0) (2025-07-31)


### Features

* add IP address tracking for players and games ([36cde49](https://github.com/diangogav/EDOpro-server-ts/commit/36cde494576b348ff83dcc9c98ecb91c568d1d9f))
* add ipAddress field to match resume storage ([98f8b51](https://github.com/diangogav/EDOpro-server-ts/commit/98f8b51c84699c873b818fba158594d11aa7cc15))
* integrate user authentication in JoinHandler and MercuryJoinHandler ([7d94334](https://github.com/diangogav/EDOpro-server-ts/commit/7d9433428fc52e5a7b09a68ca6d8cca7c84de9ea))
* **stats:** add ipAddress parameter to DuelResumeCreator ([e5b3383](https://github.com/diangogav/EDOpro-server-ts/commit/e5b33837a82d9afb0c9c6ea707edfe1cae13377f))
* **stats:** add ipAddress to basic stats calculation ([fc650cb](https://github.com/diangogav/EDOpro-server-ts/commit/fc650cb701e8dadeb6273691c2b94195d6ee86f4))


### Bug Fixes

* add missing ipAddress property to MatchHistory games ([f2cdbb4](https://github.com/diangogav/EDOpro-server-ts/commit/f2cdbb465e02a138a024044b5c07f17830ccb41f))
* **MercuryRoom:** clear roomname property in toPresentation method ([d7b25e1](https://github.com/diangogav/EDOpro-server-ts/commit/d7b25e1704655513e7720ee4565d7ab822beae57))
* **security:** update brace-expansion to resolve ReDoS vulnerability ([#175](https://github.com/diangogav/EDOpro-server-ts/issues/175)) ([2df4318](https://github.com/diangogav/EDOpro-server-ts/commit/2df4318ae5b486e144a134373098942fc71772f2))
* update mercury version to 4962 ([cc91853](https://github.com/diangogav/EDOpro-server-ts/commit/cc91853d7c14e45a867d04f4623abbdc1b4f7faa))

## [2.8.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.7.0...v2.8.0) (2025-06-23)


### Features

* add password validation for joining duels ([#171](https://github.com/diangogav/EDOpro-server-ts/issues/171)) ([1bf6b4b](https://github.com/diangogav/EDOpro-server-ts/commit/1bf6b4b244b51cc04eceef54a4f13df828f4097d))

## [2.7.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.6.0...v2.7.0) (2025-05-18)


### Features

* add ranked flag to distinguish ranked/unranked duels ([76c86ef](https://github.com/diangogav/EDOpro-server-ts/commit/76c86ef7ca1c7b28d0b7ed845867d761dcf17ab7))
* added otto and toot ([aa2f685](https://github.com/diangogav/EDOpro-server-ts/commit/aa2f6852c65d49f4d576c2730e86985121a6fce6))
* added otto and toot ([6e31940](https://github.com/diangogav/EDOpro-server-ts/commit/6e31940c6c132ce1fc48f662da294f956bf566d4))
* **room:** add players ready validation before starting duel ([af1522d](https://github.com/diangogav/EDOpro-server-ts/commit/af1522db6cbe494490df312409bf7c6a25aee8e4))
* update server messages to English ([#167](https://github.com/diangogav/EDOpro-server-ts/issues/167)) ([467a474](https://github.com/diangogav/EDOpro-server-ts/commit/467a474e2368e7598fd9a74b0275a28b7059484c))


### Bug Fixes

* **docker:** required packages ([#164](https://github.com/diangogav/EDOpro-server-ts/issues/164)) ([a40fe11](https://github.com/diangogav/EDOpro-server-ts/commit/a40fe11d1a635bd2a67779dbad08b497bcf0ac49))
* fix basic stats calculator test ([#166](https://github.com/diangogav/EDOpro-server-ts/issues/166)) ([a9ffb23](https://github.com/diangogav/EDOpro-server-ts/commit/a9ffb2356d845a15f704b77b6fb06937dd3af18f))

## [2.6.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.5.0...v2.6.0) (2025-04-23)


### Features

* add support for Rush Ritual monsters ([bf2d69b](https://github.com/diangogav/EDOpro-server-ts/commit/bf2d69b2ecfca8365e557d49d33070b77d8f097d))
* logs for web socket ([44d66d4](https://github.com/diangogav/EDOpro-server-ts/commit/44d66d42eaa59b268324bec3352665c6fb82946f))
* **mercury:** :sparkles: Identifie ranked mrcury rooms ([2eb0f1e](https://github.com/diangogav/EDOpro-server-ts/commit/2eb0f1eb09813b88b61b8804be7e3beb13c66933))
* **mercury:** :zap: added ocg command ([#154](https://github.com/diangogav/EDOpro-server-ts/issues/154)) ([112c854](https://github.com/diangogav/EDOpro-server-ts/commit/112c854233feb58295edaf6eb827f1974451a692))
* **room:** improve player position handling in waiting state ([9fa926f](https://github.com/diangogav/EDOpro-server-ts/commit/9fa926ff7df0e9836297933585ec42482a938b71))


### Bug Fixes

* **duel:** fix reconnection logic for tag duels ([1f830e5](https://github.com/diangogav/EDOpro-server-ts/commit/1f830e54b717d3b49bf2949cff53779d016a449c))
* md command ([8ae654d](https://github.com/diangogav/EDOpro-server-ts/commit/8ae654d4817d4b1ace48356026aaf162166460c1))
* **mercury:** :bug: fix goat lflist index ([0e49a07](https://github.com/diangogav/EDOpro-server-ts/commit/0e49a078335ed9b210328e3611721775a4e9aa65))
* **mercury:** :bug: the join message is intercepted to make the ban list compatible with edo pro ([d6679df](https://github.com/diangogav/EDOpro-server-ts/commit/d6679df2d7f7429ffd46c7af09414455bdbc26ba))
* **mercury:** prevent duplicate game state updates by processing messages only from first player ([9ef85a9](https://github.com/diangogav/EDOpro-server-ts/commit/9ef85a98c41b9ea2e1abfb18c7eb17e04a30cd9c))
* show ban list hash in client based on mercury ([9ce0436](https://github.com/diangogav/EDOpro-server-ts/commit/9ce04360482e866c29cd546eaee3fedb38fceb43))

## [2.5.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.4.0...v2.5.0) (2025-04-02)


### Features

* season 4 ([1efff33](https://github.com/diangogav/EDOpro-server-ts/commit/1efff336b45c5cd329bcfc54af19da4a17acdd15))
* update mercury bin ([31f3f67](https://github.com/diangogav/EDOpro-server-ts/commit/31f3f67acc1738a84f8c7023adb1d7e9593abb44))


### Bug Fixes

* rank validator ([4d98554](https://github.com/diangogav/EDOpro-server-ts/commit/4d985547427c38f54d222620ba676fdbb4d03b6b))
* season 4 in matches and duels ([3bc2824](https://github.com/diangogav/EDOpro-server-ts/commit/3bc2824725de704b9f82c2e726f78b10d52dd55d))
* season in player stats ([3bd898d](https://github.com/diangogav/EDOpro-server-ts/commit/3bd898ddf0c788e82038ae49cabea0c34948d058))

## [2.4.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.3.0...v2.4.0) (2024-11-15)


### Features

* added season property to player stats ([416fc32](https://github.com/diangogav/EDOpro-server-ts/commit/416fc32a41e141344450fed7f1136ca7894bf58b))


### Bug Fixes

* :bug: Validate max card count in deck validation ([34d520e](https://github.com/diangogav/EDOpro-server-ts/commit/34d520ee656837c7ab03f0d41ba3d7b6e73121ea))
* :hammer: Fix name in global stats script ([#142](https://github.com/diangogav/EDOpro-server-ts/issues/142)) ([46b571b](https://github.com/diangogav/EDOpro-server-ts/commit/46b571bd1e9e4009c07471bedad285c5d7d92e4b))
* comment reconnect validation ([59575a0](https://github.com/diangogav/EDOpro-server-ts/commit/59575a03a154d5d1e0fa9c02f321188d156557ea))
* spectator cache buffer after timeout duel finish ([836a5b3](https://github.com/diangogav/EDOpro-server-ts/commit/836a5b3a1c4b36964fb432318eeac558f011e85d))
* validate socket state in player reconnection ([e60b55b](https://github.com/diangogav/EDOpro-server-ts/commit/e60b55bac071e219c16b545f137347c47b48a92a))

## [2.3.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.2.1...v2.3.0) (2024-10-26)


### Features

* :sparkles: Custom commands for mercury rooms ([#131](https://github.com/diangogav/EDOpro-server-ts/issues/131)) ([2ad3534](https://github.com/diangogav/EDOpro-server-ts/commit/2ad3534b6d3630234eaebb3e17889ea26db18b5f))


### Bug Fixes

* :adhesive_bandage: Spectators entering from the lobby watched the duel with errors ([62d9853](https://github.com/diangogav/EDOpro-server-ts/commit/62d9853a994a7a7baec3cfe7e5d7fd461889b833))
* :bug: Fix alternatives commands ([d094240](https://github.com/diangogav/EDOpro-server-ts/commit/d09424078127736f5c6580a995d10c0bb9582b87))

## [2.2.1](https://github.com/diangogav/EDOpro-server-ts/compare/v2.2.0...v2.2.1) (2024-08-30)


### Bug Fixes

* :bug: Mercury rooms were not returned to show them in real time on the web ([#129](https://github.com/diangogav/EDOpro-server-ts/issues/129)) ([1aeac54](https://github.com/diangogav/EDOpro-server-ts/commit/1aeac5495d221e365804b1677cafdf395163fbcf))
* :bug: Visual errors corrected when reconnecting in edopro rooms ([#128](https://github.com/diangogav/EDOpro-server-ts/issues/128)) ([07f0d3e](https://github.com/diangogav/EDOpro-server-ts/commit/07f0d3e3c9fb2669a5c737d150e146ab5982cc6d))

## [2.2.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.1.5...v2.2.0) (2024-08-30)


### Features

* :sparkles: Mercury rooms are now integrated with the websockets tracking system ([086a107](https://github.com/diangogav/EDOpro-server-ts/commit/086a1078288d08a143ea2132e05702780c6f053b))

## [2.1.5](https://github.com/diangogav/EDOpro-server-ts/compare/v2.1.4...v2.1.5) (2024-08-28)


### Bug Fixes

* :bug: Fix duel status for mercury duels in edopro lobby ([688fb22](https://github.com/diangogav/EDOpro-server-ts/commit/688fb22b6453fc30e19db1dc3f98d9392c4ccb6f))

## [2.1.4](https://github.com/diangogav/EDOpro-server-ts/compare/v2.1.3...v2.1.4) (2024-08-20)


### Bug Fixes

* :ambulance: Fix score in draw duel ([5ea62b4](https://github.com/diangogav/EDOpro-server-ts/commit/5ea62b466ed062fb10ac71382f9152a8a7d34f4a))

## [2.1.3](https://github.com/diangogav/EDOpro-server-ts/compare/v2.1.2...v2.1.3) (2024-08-18)


### Bug Fixes

* :bug: Relay player order ([a11dc89](https://github.com/diangogav/EDOpro-server-ts/commit/a11dc897dc01e5c9a84c78557cd3b62a490b8f5c))

## [2.2.0](https://github.com/diegofcornejo/EDOpro-server-ts/compare/v2.1.2...v2.2.0) (2024-08-05)


### Features

* :sparkles: Added ranking points for mercury duels ([75c979f](https://github.com/diegofcornejo/EDOpro-server-ts/commit/75c979f01f0845435b571c4f06f2dde8e54597ef))
* Add buildspec file for  CI/CD on AWS Codepipeline ([e395c93](https://github.com/diegofcornejo/EDOpro-server-ts/commit/e395c93b1942e71c8e7672fb47491cf2b4f86612))
* Add consistent notes for HTTP CreateRoom method. ([f0e560d](https://github.com/diegofcornejo/EDOpro-server-ts/commit/f0e560d45fcdc44ad91ea58ee2897b150a8dbebf))
* Add GET method to sync database endpoint ([e231ecb](https://github.com/diegofcornejo/EDOpro-server-ts/commit/e231ecb80bd565103c96f65031025997ce2f181c))
* banlist validation ([00d1ffa](https://github.com/diegofcornejo/EDOpro-server-ts/commit/00d1ffa291a065ffb4b4b03ecac7fe5559adcaef))
* create unranked room if redis is not enabled ([866d9e8](https://github.com/diegofcornejo/EDOpro-server-ts/commit/866d9e8e4ebd3f8486781cbfeeda0bdd089a6ebc))
* implement SendMessageToAllRooms controller ([0eb0643](https://github.com/diegofcornejo/EDOpro-server-ts/commit/0eb0643beb76cead234423fbc3f945970d0d7ff2))
* make Redis optional for server initialization ([7037aaa](https://github.com/diegofcornejo/EDOpro-server-ts/commit/7037aaa3eb5d34b34ce4c7a8c51e11e7c3fead37))
* rollback banlist validation ([68fe03a](https://github.com/diegofcornejo/EDOpro-server-ts/commit/68fe03a71a6897e40194ecc0c5cd15c2fdc06bf0))
* send message to all rooms and clients ([587bc8e](https://github.com/diegofcornejo/EDOpro-server-ts/commit/587bc8e9891bd06eb6f3250d938957df7f334459))
* Update RoomCreator to include tournament name in notes if it is provided in the payload. ([ffdb122](https://github.com/diegofcornejo/EDOpro-server-ts/commit/ffdb1221caa5ca89dbd0985298cedf9d82b37a2a))


### Bug Fixes

* :adhesive_bandage: Fix mercury duel state transaction ([f084cda](https://github.com/diegofcornejo/EDOpro-server-ts/commit/f084cda99726484b97dbee29b4f8410592baeb48))
* :ambulance: Auth for mercury players ([#112](https://github.com/diegofcornejo/EDOpro-server-ts/issues/112)) ([d094a4f](https://github.com/diegofcornejo/EDOpro-server-ts/commit/d094a4f0016840ad7380c0d6446cfc66ba3388d2))
* :ambulance: Mercury rank points persistence, score command and messages ([c60fd9c](https://github.com/diegofcornejo/EDOpro-server-ts/commit/c60fd9c1f94a7daafd510ce87ae10e13874e3a69))
* :bug: Chat messages fixed ([fe956cb](https://github.com/diegofcornejo/EDOpro-server-ts/commit/fe956cb44d4cb4ef66fbef5544ef9a9932635326))
* convert utf8 password to utf16 at RoomCreator ([8d96b99](https://github.com/diegofcornejo/EDOpro-server-ts/commit/8d96b998dd8cd661acd1cf3cc32cbdaf347f52f6))
* default tcg banlist for mercury ([ff0f6c6](https://github.com/diegofcornejo/EDOpro-server-ts/commit/ff0f6c6a6d51cf4e794b1d791d3bd7a8fb98fcba))
* Dockerfile build server stage ([0c3b528](https://github.com/diegofcornejo/EDOpro-server-ts/commit/0c3b5285b8e407026e4eae71aa8d97e3fe548ecf))
* Dockerfile build server stage ([ec535c5](https://github.com/diegofcornejo/EDOpro-server-ts/commit/ec535c53869c5795e5407f2d93b34b9f46239b38))
* duplicated chat messages at mercury caused by extends to RoomState at MercuryJoinHandler ([7fbfc78](https://github.com/diegofcornejo/EDOpro-server-ts/commit/7fbfc782858a8233ebb94cfd151116704751116a))
* Grave flag ([090007a](https://github.com/diegofcornejo/EDOpro-server-ts/commit/090007ab1cf4ebd07c09253a0bb027a1e09532bb))
* **linter:** refactor redis optional to comply with linter rules ([4cfb84c](https://github.com/diegofcornejo/EDOpro-server-ts/commit/4cfb84cdbee10729e3a167cc2b03de79511dfeee))
* mercury lflist links ([721721e](https://github.com/diegofcornejo/EDOpro-server-ts/commit/721721e1b98063319462e526d476d40a8809a375))
* mercury lflist links ([825141a](https://github.com/diegofcornejo/EDOpro-server-ts/commit/825141aea1475687eb59520151f698418ca654f5))
* player to spectator validation now is with socket id and not with player name ([1e62f23](https://github.com/diegofcornejo/EDOpro-server-ts/commit/1e62f239e9e0f4c6bda5a8bc2f8c6d236d5389cc))
* player winner message when player surrenders ([db0d471](https://github.com/diegofcornejo/EDOpro-server-ts/commit/db0d471d7526142aa47fa1ba4266915fc475f475))
* racing code for handleUpdatedDeck and handleReady ([64e9667](https://github.com/diegofcornejo/EDOpro-server-ts/commit/64e9667b675a6a0608de30d3167f73d9b2418421))
* remove dangling rooms when creation crash from client ([9b97063](https://github.com/diegofcornejo/EDOpro-server-ts/commit/9b97063c9f24c8a398f57b08247ef59d1730bddd))
* spectators message working in mercury ([6acfcbd](https://github.com/diegofcornejo/EDOpro-server-ts/commit/6acfcbde778f1123bdaf7b444e8fe5e104309b38))
* update Dockerfile to include curl and git dependencies ([45cf18a](https://github.com/diegofcornejo/EDOpro-server-ts/commit/45cf18a60f76c1636f9e031d531bf2afbfb8910d))
* update vulnerable dependencies to secure versions ([e84361c](https://github.com/diegofcornejo/EDOpro-server-ts/commit/e84361c8b214fc05f5ebe7bfd8838a341a3dc082))
* winner reasons messages ([179716f](https://github.com/diegofcornejo/EDOpro-server-ts/commit/179716f1b557d8766da9015a03e965877a5c566d))

## [2.1.2](https://github.com/diangogav/EDOpro-server-ts/compare/v2.1.1...v2.1.2) (2024-08-05)


### Bug Fixes

* :ambulance: Mercury rank points persistence, score command and messages ([c60fd9c](https://github.com/diangogav/EDOpro-server-ts/commit/c60fd9c1f94a7daafd510ce87ae10e13874e3a69))

## [2.1.1](https://github.com/diangogav/EDOpro-server-ts/compare/v2.1.0...v2.1.1) (2024-08-04)


### Bug Fixes

* :ambulance: Auth for mercury players ([#112](https://github.com/diangogav/EDOpro-server-ts/issues/112)) ([d094a4f](https://github.com/diangogav/EDOpro-server-ts/commit/d094a4f0016840ad7380c0d6446cfc66ba3388d2))

## [2.1.0](https://github.com/diangogav/EDOpro-server-ts/compare/v2.0.0...v2.1.0) (2024-08-04)


### Features

* :sparkles: Added ranking points for mercury duels ([75c979f](https://github.com/diangogav/EDOpro-server-ts/commit/75c979f01f0845435b571c4f06f2dde8e54597ef))
* Add consistent notes for HTTP CreateRoom method. ([f0e560d](https://github.com/diangogav/EDOpro-server-ts/commit/f0e560d45fcdc44ad91ea58ee2897b150a8dbebf))
* banlist validation ([00d1ffa](https://github.com/diangogav/EDOpro-server-ts/commit/00d1ffa291a065ffb4b4b03ecac7fe5559adcaef))
* create unranked room if redis is not enabled ([866d9e8](https://github.com/diangogav/EDOpro-server-ts/commit/866d9e8e4ebd3f8486781cbfeeda0bdd089a6ebc))
* implement SendMessageToAllRooms controller ([0eb0643](https://github.com/diangogav/EDOpro-server-ts/commit/0eb0643beb76cead234423fbc3f945970d0d7ff2))
* make Redis optional for server initialization ([7037aaa](https://github.com/diangogav/EDOpro-server-ts/commit/7037aaa3eb5d34b34ce4c7a8c51e11e7c3fead37))
* rollback banlist validation ([68fe03a](https://github.com/diangogav/EDOpro-server-ts/commit/68fe03a71a6897e40194ecc0c5cd15c2fdc06bf0))
* send message to all rooms and clients ([587bc8e](https://github.com/diangogav/EDOpro-server-ts/commit/587bc8e9891bd06eb6f3250d938957df7f334459))
* Update RoomCreator to include tournament name in notes if it is provided in the payload. ([ffdb122](https://github.com/diangogav/EDOpro-server-ts/commit/ffdb1221caa5ca89dbd0985298cedf9d82b37a2a))


### Bug Fixes

* :adhesive_bandage: Fix mercury duel state transaction ([f084cda](https://github.com/diangogav/EDOpro-server-ts/commit/f084cda99726484b97dbee29b4f8410592baeb48))
* :bug: Chat messages fixed ([fe956cb](https://github.com/diangogav/EDOpro-server-ts/commit/fe956cb44d4cb4ef66fbef5544ef9a9932635326))
* convert utf8 password to utf16 at RoomCreator ([8d96b99](https://github.com/diangogav/EDOpro-server-ts/commit/8d96b998dd8cd661acd1cf3cc32cbdaf347f52f6))
* default tcg banlist for mercury ([ff0f6c6](https://github.com/diangogav/EDOpro-server-ts/commit/ff0f6c6a6d51cf4e794b1d791d3bd7a8fb98fcba))
* duplicated chat messages at mercury caused by extends to RoomState at MercuryJoinHandler ([7fbfc78](https://github.com/diangogav/EDOpro-server-ts/commit/7fbfc782858a8233ebb94cfd151116704751116a))
* **linter:** refactor redis optional to comply with linter rules ([4cfb84c](https://github.com/diangogav/EDOpro-server-ts/commit/4cfb84cdbee10729e3a167cc2b03de79511dfeee))
* mercury lflist links ([721721e](https://github.com/diangogav/EDOpro-server-ts/commit/721721e1b98063319462e526d476d40a8809a375))
* mercury lflist links ([825141a](https://github.com/diangogav/EDOpro-server-ts/commit/825141aea1475687eb59520151f698418ca654f5))
* player to spectator validation now is with socket id and not with player name ([1e62f23](https://github.com/diangogav/EDOpro-server-ts/commit/1e62f239e9e0f4c6bda5a8bc2f8c6d236d5389cc))
* player winner message when player surrenders ([db0d471](https://github.com/diangogav/EDOpro-server-ts/commit/db0d471d7526142aa47fa1ba4266915fc475f475))
* remove dangling rooms when creation crash from client ([9b97063](https://github.com/diangogav/EDOpro-server-ts/commit/9b97063c9f24c8a398f57b08247ef59d1730bddd))
* spectators message working in mercury ([6acfcbd](https://github.com/diangogav/EDOpro-server-ts/commit/6acfcbde778f1123bdaf7b444e8fe5e104309b38))
* update Dockerfile to include curl and git dependencies ([45cf18a](https://github.com/diangogav/EDOpro-server-ts/commit/45cf18a60f76c1636f9e031d531bf2afbfb8910d))
* update vulnerable dependencies to secure versions ([e84361c](https://github.com/diangogav/EDOpro-server-ts/commit/e84361c8b214fc05f5ebe7bfd8838a341a3dc082))
* winner reasons messages ([179716f](https://github.com/diangogav/EDOpro-server-ts/commit/179716f1b557d8766da9015a03e965877a5c566d))
