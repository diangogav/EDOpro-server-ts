import { decodeClientPacket } from "@ygopro/messages/decodeClientPacket";
import { RoomFinalizer } from "../RoomStatePorts";
import { EventEmitter } from "events";

import { PlayerInfoMessage } from "@shared/messages/client-to-server/PlayerInfoMessage";
import { YGOProRoomState } from "../YGOProRoomState";

import { OCGCore } from "@ygopro/ocgcore-worker/ocgcore";

import { container } from "@shared/dependency-injection";
import { EventBus } from "@shared/event-bus/EventBus";
import { Commands } from "@shared/messages/Commands";
import { ClientMessage } from "@shared/messages/MessageProcessor";
import { Logger } from "@shared/logger/domain/Logger";
import {
	buildDamageDealt,
	buildTurnStarted,
	DuelEventContext,
} from "@shared/room/domain/duel-events/DuelEventDecoders";
import { ISocket } from "@shared/socket/domain/ISocket";
import { Team } from "@shared/room/Team";
import { ReconnectionTokenIssuer } from "@shared/room/domain/reconnect/ReconnectionTokenIssuer";
import { ReconnectionAckMessage } from "@shared/messages/server-to-client/ReconnectionAckMessage";
import { DuelTurnClientMessage } from "@shared/messages/server-to-client/DuelTurnClientMessage";
import { MatchContext } from "@shared/room/domain/lifecycle/MatchLifecycleHook";
import { createRoomAnnounce } from "@shared/room/domain/lifecycle/RoomAnnounce";
import { createRoomNotify } from "@shared/room/domain/lifecycle/RoomNotify";
import { config } from "src/config";

import { YGOProClient } from "../../../client/domain/YGOProClient";
import { DuelRecord } from "../DuelRecord";
import { resolveJoinerIdentityWithTimeout } from "../resolveJoinerIdentityWithTimeout";
import { YGOProRoom } from "../YGOProRoom";
import { findMidDuelReconnectingPlayer } from "@shared/room/domain/findMidDuelReconnectingPlayer";
import { getMessageIdentifier } from "../../../utils/response-time-utils";

import {
	ChatColor,
	OcgcoreScriptConstants,
	YGOProCtosUpdateDeck,
	YGOProMsgDamage,
	YGOProMsgNewTurn,
	YGOProMsgPayLpCost,
	YGOProMsgRecover,
	YGOProMsgStart,
	YGOProMsgWin,
	YGOProStocChat,
	YGOProStocDuelEnd,
	YGOProStocDuelStart,
	YGOProStocGameMsg,
	YGOProStocReplay,
	YGOProStocTeammateSurrender,
} from "ygopro-msg-encode";
import { EvrpSerializer } from "../replay/EvrpSerializer";
import {
	MatchReplayCapture,
	MatchReplayGameCapture,
} from "@shared/room/domain/match/domain/MatchReplayCapture";
import { GameOverDomainEvent } from "@shared/room/domain/match/domain/domain-events/GameOverDomainEvent";
import { logReconnectAttempt } from "@shared/room/domain/reconnect/logReconnectAttempt";
import { redactSecret } from "@shared/logger/domain/redactSecret";

export class YGOProDuelingState extends YGOProRoomState {
	private readonly eventBus: EventBus;
	private readonly ocgCore: OCGCore;
	private readonly pendingSurrenders = new Set<number>();
	/** The replays sent at the end of the match, handed to GAME_OVER subscribers. */
	private replayCapture: MatchReplayCapture | null = null;

	constructor(
		private readonly room: YGOProRoom,
		eventEmitter: EventEmitter,
		private readonly logger: Logger,
		private readonly finalizer: RoomFinalizer,
	) {
		super(eventEmitter);
		this.logger = logger.child({ file: "MercuryDuelingState" });
		this.ocgCore = new OCGCore(this.room, this.logger);
		this.handle();
		this.eventBus = container.get(EventBus);

		this.eventEmitter.on(
			"JOIN",
			(message: ClientMessage, room: YGOProRoom, socket: ISocket) =>
				void this.handleJoin.bind(this)(message, room, socket),
		);

		this.eventEmitter.on(
			Commands.UPDATE_DECK as unknown as string,
			(message: ClientMessage, room: YGOProRoom, socket: ISocket) =>
				void this.handleUpdateDeck.bind(this)(message, room, socket),
		);

		this.eventEmitter.on(
			Commands.RESPONSE as unknown as string,
			(message: ClientMessage, room: YGOProRoom, client: YGOProClient) =>
				void this.handleResponse.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.TIME_CONFIRM as unknown as string,
			(message: ClientMessage, room: YGOProRoom, client: YGOProClient) =>
				void this.handleTimeConfirm.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			"FINISH_DUEL_BY_TIMEOUT",
			(winMsg: YGOProMsgWin) => void this.handleWinCondition.bind(this)(winMsg),
		);

		this.eventEmitter.on(
			Commands.SURRENDER as unknown as string,
			(_message: ClientMessage, _room: YGOProRoom, client: YGOProClient) =>
				void this.handleSurrender.bind(this)(client),
		);

		this.eventEmitter.on(
			"EXPRESS_RECONNECT",
			(message: ClientMessage, room: YGOProRoom, socket: ISocket) =>
				void this.handleExpressReconnect.bind(this)(message, room, socket),
		);
	}

	private async handle(): Promise<void> {
		this.logger.info("handle");

		const duelRecord = await this.ocgCore.init();
		this.room.addDuelRecord(duelRecord);
		this.ocgCore.resetResponseRequestState();

		this.ocgCore.messageMiddleware.on(
			YGOProMsgWin,
			(msg) => {
				this.logger.info(`Winner: player=${msg.player}, type=${msg.type}`);
				// Clients receive MSG_WIN early in this sequence; if anything after
				// that throws, they would wait forever for CHANGE_SIDE/DUEL_END.
				// Fail towards closing the room so nobody is stranded on WinScreen.
				this.handleWinCondition(msg).catch((error) => {
					this.logger.error(`handleWinCondition failed: ${String(error)}`);
					try {
						this.sendDuelEndAndDisconnect();
					} catch (sendError) {
						this.logger.error(`sendDuelEndAndDisconnect failed: ${String(sendError)}`);
					}
					this.removeRoom();
				});

				return msg;
			},
			100,
		);

		this.ocgCore.messageMiddleware.on(YGOProMsgNewTurn, (msg) => {
			if (this.room.isTag && (msg.player & 0x2) === 0) {
				this.pendingSurrenders.clear();
			}
			this.publishTurnStart(msg.player);
			this.broadcastRoomUpdate();
			return msg;
		});

		this.ocgCore.messageMiddleware.on(YGOProMsgDamage, (msg) => {
			const team = this.resolveTeam(msg.player);
			this.room.decreaseLps(team, msg.value);
			this.publishLpEvent("duel.damage", msg.player, msg.value);
			this.broadcastRoomUpdate();
			return msg;
		});

		this.ocgCore.messageMiddleware.on(YGOProMsgRecover, (msg) => {
			const team = this.resolveTeam(msg.player);
			this.room.increaseLps(team, msg.value);
			this.publishLpEvent("duel.recover", msg.player, msg.value);
			this.broadcastRoomUpdate();
			return msg;
		});

		this.ocgCore.messageMiddleware.on(YGOProMsgPayLpCost, (msg) => {
			const team = this.resolveTeam(msg.player);
			this.room.decreaseLps(team, msg.cost);
			this.publishLpEvent("duel.lp-cost", msg.player, msg.cost);
			this.broadcastRoomUpdate();
			return msg;
		});

		const [player0DeckCount, player0ExtraCount, player1DeckCount, player1ExtraCount] =
			await Promise.all([
				this.ocgCore.queryFieldCount({
					team: Team.PLAYER,
					location: OcgcoreScriptConstants.LOCATION_DECK,
				}),
				this.ocgCore.queryFieldCount({
					team: Team.PLAYER,
					location: OcgcoreScriptConstants.LOCATION_EXTRA,
				}),
				this.ocgCore.queryFieldCount({
					team: Team.OPPONENT,
					location: OcgcoreScriptConstants.LOCATION_DECK,
				}),
				this.ocgCore.queryFieldCount({
					team: Team.OPPONENT,
					location: OcgcoreScriptConstants.LOCATION_EXTRA,
				}),
			]);

		const createStartMsg = (playerType: number) =>
			new YGOProStocGameMsg().fromPartial({
				msg: new YGOProMsgStart().fromPartial({
					playerType,
					duelRule: this.room.hostInfo.duel_rule,
					startLp0: this.room.hostInfo.start_lp,
					startLp1: this.room.hostInfo.start_lp,
					player0: {
						deckCount: player0DeckCount,
						extraCount: player0ExtraCount,
					},
					player1: {
						deckCount: player1DeckCount,
						extraCount: player1ExtraCount,
					},
				}),
			});

		const side0Players = this.ocgCore.getPlayersAtIngamePosition(0);
		const side1Players = this.ocgCore.getPlayersAtIngamePosition(1);

		side0Players.forEach((p) =>
			p.sendMessageToClient(Buffer.from(createStartMsg(0).toFullPayload())),
		);
		side1Players.forEach((p) =>
			p.sendMessageToClient(Buffer.from(createStartMsg(1).toFullPayload())),
		);

		const watcherType = this.room.isPositionSwapped ? 0x11 : 0x10;
		const watcherStartMessage = createStartMsg(watcherType);
		const spectators = this.room.spectators as YGOProClient[];
		spectators.forEach((spectator) => {
			spectator.sendMessageToClient(Buffer.from(watcherStartMessage.toFullPayload()));
		});

		this.room.saveMessageToDuelRecord(watcherStartMessage.msg!);

		this.ocgCore.refreshZones({
			player: Team.PLAYER,
			location: OcgcoreScriptConstants.LOCATION_EXTRA,
		});
		this.ocgCore.refreshZones({
			player: Team.OPPONENT,
			location: OcgcoreScriptConstants.LOCATION_EXTRA,
		});

		this.notifyDuelStart(this.room);
		this.room.reservedDuel?.markStarted(this.room.matchId);
		this.ocgCore.advance();
	}

	private async handleJoin(
		message: ClientMessage,
		room: YGOProRoom,
		socket: ISocket,
	): Promise<void> {
		this.logger.info("handleJoin");

		// Reservation gate: past WAITING, a reserved room keeps its seats closed
		// to third parties — the join string alone never buys a seat. The gate
		// admits watch-stamped sockets (spectate-only by construction) alongside
		// a reserved player's own reconnect (its ticket-resolved identity is in
		// the reservation set); both proceed below unchanged.
		if (!room.reservationAdmits(socket)) {
			room.rejectReservedJoin(socket);
			return;
		}

		const playerInfoMessage = new PlayerInfoMessage(message.previousMessage, message.data.length);
		// The identity resolution awaits the database, yielding the event loop,
		// so the eligibility check and the seat change must run as ONE exclusive
		// section — otherwise two concurrent joins could both observe the seat
		// as reclaimable before either takes it. Same lock (and same
		// hold-across-resolver idiom) as the WAITING admission.
		await room.mutex.runExclusive(async () => {
			// A ranked seat is bound to an account id, so the joiner's identity is
			// resolved BEFORE the reconnect decision — the display name alone never
			// identifies anyone. Casual rooms bind by address and liveness instead
			// and never consult the resolver.
			let joinerUserId: string | null = null;
			if (room.ranked) {
				try {
					joinerUserId = await resolveJoinerIdentityWithTimeout(room, socket, playerInfoMessage);
				} catch (error) {
					// Fail closed: with the resolver unreachable — erroring, or hung
					// past the bounded timeout — nobody's identity is proven, so no
					// seat may change hands. The joiner waits in the stands (a legit
					// player can simply rejoin once the resolver recovers) instead of
					// hanging with no response. This catch keeps the resolver failure
					// off the voided JOIN promise; a later synchronous throw inside
					// this exclusive section still surfaces to the global handler
					// (the process survives it and the mutex releases).
					this.logger.error(`resolveJoinerIdentity failed: ${String(error)}`);
					this.admitAsSpectator(room, socket, playerInfoMessage);
					return;
				}
			}
			// The shared seam honors the watch stamp: a "w,<roomId>" joiner asked to
			// spectate, never to take a seat, so a name match must not reconnect it.
			const playerAlreadyInRoom = findMidDuelReconnectingPlayer({
				players: room.players,
				name: playerInfoMessage.name,
				socket,
				roomId: room.id,
				ranked: room.ranked,
				joinerUserId,
			});

			if (!(playerAlreadyInRoom instanceof YGOProClient)) {
				this.admitAsSpectator(room, socket, playerInfoMessage);
				return;
			}

			// Ranked rooms bind an external seat to the joiner's account, so the
			// server compared the socket's account against the seat owner only there.
			logReconnectAttempt(this.logger, {
				path: "by-name",
				outcome: "matched",
				socket,
				client: playerAlreadyInRoom,
				identityChecked: this.room.ranked && playerAlreadyInRoom.credential?.kind === "external",
			});
			this.room.reconnect(playerAlreadyInRoom, socket);
		});
	}

	private admitAsSpectator(
		room: YGOProRoom,
		socket: ISocket,
		playerInfoMessage: PlayerInfoMessage,
	): void {
		const spectator = room.createSpectatorUnsafe(socket, playerInfoMessage.name);
		room.startAccountVerification(spectator, socket.resolvedUserId ?? null, playerInfoMessage);
		room.addSpectatorUnsafe(spectator);
		spectator.sendMessageToClient(Buffer.from(new YGOProStocDuelStart().toFullPayload()));
		room.sendPreviousDuelsHistoricalMessages(spectator);
		room.sendCurrentDuelHistoricalMessages(spectator);
	}

	private async handleUpdateDeck(
		message: ClientMessage,
		_room: YGOProRoom,
		player: YGOProClient,
	): Promise<void> {
		player.logger.info("handleUpdateDeck");
		if (!player.isReconnecting || !player.deck) {
			return;
		}

		const updateDeckMessage = decodeClientPacket(
			new YGOProCtosUpdateDeck(),
			message.data,
			player.logger,
		);
		if (!updateDeckMessage) {
			return;
		}

		if (!player.deck.isSideDeckValid(updateDeckMessage.deck.main, updateDeckMessage.deck.side)) {
			const status = (player.position << 4) | 0x0a;
			player.sendMessageToClient(
				this.room.messageSender.playerChangeMessage(player.position, status),
			);
			return;
		}

		await this.resyncBoard(player);
		player.clearReconnecting();
	}

	// Re-sends the full in-duel board state to a (re)connecting player. Reused by
	// both the deck-resubmission reconnect (handleUpdateDeck) and the token-based
	// express reconnect (handleExpressReconnect). The board re-sync is OCGCore
	// specific and therefore intentionally NOT part of the shared reconnect layer.
	private async resyncBoard(player: YGOProClient): Promise<void> {
		player.sendMessageToClient(Buffer.from(new YGOProStocDuelStart().toFullPayload()));
		this.ocgCore.sendStartMessageForReconnect(player);
		this.ocgCore.sendTurnMessages(player);
		this.ocgCore.sendPhaseMessage(player);
		await this.ocgCore.sendRequestFieldMessage(player);
		await this.ocgCore.sendRefreshZonesMessages(player);
		await this.ocgCore.sendDeckReversedAndTopMessages(player);
		await this.ocgCore.sendReconnectTimeLimitAndResponseState(player);
	}

	private async handleExpressReconnect(
		message: ClientMessage,
		room: YGOProRoom,
		socket: ISocket,
	): Promise<void> {
		this.logger.info("EXPRESS_RECONNECT");
		const token = message.data.toString("utf8");

		const player = ReconnectionTokenIssuer.resolve(
			token,
			room.id,
			(client) => client instanceof YGOProClient,
		) as YGOProClient | null;
		if (!player) {
			this.logger.info(`EXPRESS_RECONNECT: no player for token ${redactSecret(token)}`);
			socket.send(ReconnectionAckMessage.failure());
			socket.destroy();
			return;
		}

		// 1. Acknowledge success on the freshly reopened socket.
		socket.send(ReconnectionAckMessage.success());
		// 2. Re-associate the socket and replay the lobby/init frames (room.reconnect
		//    mirrors the name-match reconnect path for ygopro).
		room.reconnect(player, socket);
		// 3. Replay the live board state.
		await this.resyncBoard(player);
		// 4. Tell the turn number, which no game message carries.
		player.sendMessageToClient(DuelTurnClientMessage.create(room.turn));
		// 5. Re-send the same token and finish.
		player.sendMessageToClient(ReconnectionTokenIssuer.resend(player, room.id));
		player.clearReconnecting();
	}

	private async handleResponse(
		message: ClientMessage,
		room: YGOProRoom,
		player: YGOProClient,
	): Promise<void> {
		player.logger.info("handleResponse");

		if (
			this.ocgCore.currentResponseSide === null ||
			player !== this.ocgCore.responsePlayer ||
			!this.ocgCore.hasOcgcore()
		) {
			return;
		}

		// One response per prompt: accepting a response clears the request state
		// below, so a second frame for the same prompt finds no open request
		// (neither a routed request nor a MSG_RETRY) and is dropped. Otherwise it
		// would start a second advance loop and the core would apply the stale
		// response to the opponent's next prompt.
		if (this.ocgCore.currentLastResponseRequestMsg === null && !this.ocgCore.isRetryingState) {
			player.logger.info("handleResponse ignored, no prompt is open");

			return;
		}

		const responseSide = this.ocgCore.currentResponseSide;
		const responseTeam = this.ocgCore.getSideTeam(responseSide);
		const responseRequestMsg = this.ocgCore.currentLastResponseRequestMsg;
		const responseBuffer = Buffer.from(message.data);

		room.currentDuelRecord?.responses.push(responseBuffer);

		// Handle time limit compensation
		if (this.ocgCore.timeLimitEnabled) {
			this.ocgCore.clearResponseTimerState(true);
			const msgType = this.ocgCore.isRetryingState
				? 0x02 // MSG_RETRY
				: responseRequestMsg
					? getMessageIdentifier(responseRequestMsg)
					: 0;
			this.ocgCore.increaseResponseTime(responseTeam, msgType, responseBuffer);
		}

		// Clear response request state (NOT responsePosition)
		this.ocgCore.clearResponseRequestState();

		// Send response to OCGCore and advance
		try {
			await this.ocgCore.setResponse(responseBuffer);
		} catch (error) {
			player.logger.error("Failed to set response in ocgcore", { error });
			room.setDuelFinished();

			return;
		}

		await this.ocgCore.advance();
	}

	private async handleTimeConfirm(
		_message: ClientMessage,
		_room: YGOProRoom,
		player: YGOProClient,
	): Promise<void> {
		player.logger.info("handleTimeConfirm");

		// Check if time limit is enabled
		if (!this.ocgCore.timeLimitEnabled) {
			return;
		}

		// Check if there's an active response request
		const responseSide = this.ocgCore.currentResponseSide;
		if (responseSide === null) {
			return;
		}

		const timerState = this.ocgCore.timerStateAccessor;

		// Check if timer is running and waiting for confirm
		if (timerState.runningPos === null || !timerState.awaitingConfirm) {
			return;
		}

		// Check if the player responding is the one who sent TIME_CONFIRM
		if (timerState.runningPos !== this.ocgCore.getSideTeam(responseSide)) {
			return;
		}

		// Verify the player is the one who should respond
		const responsePlayer = this.ocgCore.responsePlayer;
		if (!responsePlayer || player !== responsePlayer) {
			return;
		}

		// Handle TIME_CONFIRM - reschedule timer and send TIME_LIMIT to client
		await this.ocgCore.rescheduleTimerAfterConfirm(responseSide);

		// Continue the duel after confirming time
	}

	private async handleSurrender(client: YGOProClient): Promise<void> {
		if (client.isSpectator) {
			return;
		}

		this.logger.info(`Surrender by ${client.name} (position=${client.position})`);

		if (!this.room.isTag) {
			await this.executeSurrender(client);
			return;
		}

		const teammate = this.getTeammate(client);
		if (!teammate || teammate.isReconnecting) {
			this.pendingSurrenders.clear();
			await this.executeSurrender(client);
			return;
		}

		if (this.pendingSurrenders.has(client.position)) {
			return;
		}

		if (this.pendingSurrenders.has(teammate.position)) {
			this.pendingSurrenders.clear();
			await this.executeSurrender(client);
			return;
		}

		this.pendingSurrenders.add(client.position);
		const surrenderMsg = Buffer.from(new YGOProStocTeammateSurrender().toFullPayload());
		client.sendMessageToClient(surrenderMsg);
		teammate.sendMessageToClient(surrenderMsg);
	}

	private async executeSurrender(client: YGOProClient): Promise<void> {
		const winnerEnginePos = 1 - this.ocgCore.getIngamePosition(client);
		const winMsg = new YGOProMsgWin().fromPartial({
			player: winnerEnginePos,
			type: 0x0,
		});

		await this.handleWinCondition(winMsg);
	}

	private getTeammate(client: YGOProClient): YGOProClient | undefined {
		return (this.room.players as YGOProClient[]).find(
			(p) => p.team === client.team && p !== client,
		);
	}

	private async handleWinCondition(winMsg: YGOProMsgWin): Promise<void> {
		const winner = this.ocgCore.toIngamePosition(winMsg.player);

		this.logger.info(
			`handleWinCondition: player=${winMsg.player}, type=${winMsg.type}, winner=${winner}`,
		);

		if (this.room.isFinished()) {
			return;
		}

		await this.processDuelEnd(winMsg, winner);
		await this.determineNextPhase(winner);
	}

	private async processDuelEnd(winMsg: YGOProMsgWin, winner: number): Promise<void> {
		this.room.finished();
		this.room.duelWinner(winner);
		this.room.players.forEach((client) => client.notReady());

		this.broadcastWinMessage(winMsg);
		this.updateDuelRecord(winner, winMsg.type);
	}

	private broadcastWinMessage(winMsg: YGOProMsgWin): void {
		this.room.clients.forEach((client: YGOProClient) => {
			client.sendMessageToClient(this.room.messageSender.winMessage(winMsg.player, winMsg.type));
		});
	}

	private updateDuelRecord(winner: number, winType: number): void {
		const duelRecord = this.room.currentDuelRecord;
		if (!duelRecord) return;

		duelRecord.winPosition = winner;
		duelRecord.winReason = winType;
		duelRecord.endTime = new Date();
	}

	private async determineNextPhase(winner: number): Promise<void> {
		const score = this.room.matchScore();

		this.logger.info(
			`Score: team0=${score.team0}, team1=${score.team1}, bestOf=${this.room.bestOf}, isWinMatch=${this.room.isMatchFinished()}`,
		);

		if (this.room.isMatchFinished()) {
			// From here the outcome belongs to the game-over subscriber: a
			// teardown racing the replays must not record the room as abandoned.
			this.room.reservedDuel?.markGameOver();
			await this.matchLifecycle.runEnding(this.buildEndContext());
			await this.finalizeWithReplays();
			this.dispatchGameOverDomainEvent();
			this.removeRoom();

			return;
		}

		this.transitionToSideDecking(winner);
	}

	private buildEndContext(): MatchContext {
		return {
			roomId: this.room.id,
			matchId: this.room.matchId,
			ranked: this.room.ranked,
			banListName: this.room.banListName ?? "N/A",
			season: config.season,
			players: this.room.matchPlayersHistory.map((player) => ({
				id: player.id,
				team: player.team as Team,
				name: player.name,
				winner: player.winner,
			})),
			announce: createRoomAnnounce(this.room),
			notify: createRoomNotify(this.room),
		};
	}

	private transitionToSideDecking(winner: number): void {
		this.disposeCore();
		this.room.sideDecking();

		this.room.players.forEach((client: YGOProClient) => {
			client.sendMessageToClient(this.room.messageSender.changeSideMessage());
		});

		this.room.spectators.forEach((client: YGOProClient) => {
			client.sendMessageToClient(this.room.messageSender.waitingSideMessage());
		});

		this.assignSideDeckChoice(winner);
	}

	private assignSideDeckChoice(winner: number): void {
		// A DRAW (ingame position 2, neither team) has no loser to hand the turn
		// choice to. KDE Tournament Policy §IV.F: "In the case of a Duel ending in
		// a Draw, another random method should be employed to choose the deciding
		// Duelist" — flag the room so side-decking re-enters RPS.
		if (winner !== Team.PLAYER && winner !== Team.OPPONENT) {
			this.room.turnChoiceRequiresRps = true;

			return;
		}

		this.room.turnChoiceRequiresRps = false;
		const looser = this.room.players.find((client: YGOProClient) => {
			const isLoserTeam =
				winner === Team.PLAYER ? client.team === Team.OPPONENT : client.team === Team.PLAYER;
			const positionMod =
				winner === Team.PLAYER
					? client.position % this.room.team1
					: client.position % this.room.team0;
			return positionMod === Team.PLAYER && isLoserTeam;
		});

		if (looser) {
			this.room.setClientWhoChoosesTurn(looser);
		}
	}

	private async finalizeWithReplays(): Promise<void> {
		this.logger.info("Finalizing match and sending replays");

		this.removeAllListener();
		this.disposeCore();
		const games = await this.sendAllReplays();
		const evrp = await this.sendAllEvrp();
		this.replayCapture = { games, evrp, seats: this.replaySeats() };
		this.sendDuelEndAndDisconnect();
	}

	/**
	 * Public so YGOProRoom.setDuelFinished() can dispose THIS state's OCGCore
	 * before delegating to waiting() on the ocgcore-error recovery path
	 * (handleResponse's catch, above). Every other exit from dueling disposes
	 * before transitioning (see finalizeWithReplays and
	 * transitionToSideDecking) — this path must too, or the core leaks.
	 */
	disposeCore(): void {
		if (this.ocgCore.hasOcgcore()) {
			this.ocgCore.dispose();
			this.logger.info("OCGCore disposed");
		}
	}

	private async sendAllReplays(): Promise<MatchReplayGameCapture[]> {
		const duelRecords = this.room.duelRecords;
		const games: MatchReplayGameCapture[] = [];

		for (let i = 0; i < duelRecords.length; i++) {
			const record = duelRecords[i];
			const replay = this.buildReplay(i, record);
			games.push({
				yrp: replay?.file ?? null,
				winPosition: record.winPosition ?? null,
				winReason: record.winReason ?? null,
				startedAt: record.startTime,
				endedAt: record.endTime ?? null,
			});
			if (!replay) continue;

			this.broadcastReplay(i + 1, duelRecords.length, replay.payload);
		}

		return games;
	}

	private replaySeats(): MatchReplayCapture["seats"] {
		return this.room.players.map((client: YGOProClient) => ({
			userId: client.isInternal ? null : client.id,
			team: client.team,
			position: client.position,
			isBot: client.isInternal,
		}));
	}

	/**
	 * Serialize all duel records into the .evrp envelope and broadcast the
	 * chunked frames to every connected client.
	 *
	 * Called AFTER sendAllReplays() so .yrp delivery is never interrupted (R2).
	 * Any serialization or send failure is caught and logged; it MUST NOT
	 * propagate to the caller (R2 failure isolation).
	 */
	private async sendAllEvrp(): Promise<Buffer | null> {
		try {
			const gz = EvrpSerializer.serialize(this.room, this.room.duelRecords);
			const frames = EvrpSerializer.toFrames(gz);

			this.logger.info(`Sending EVRP export: ${frames.length} chunk(s), ~${gz.length} bytes gzip`);

			for (const frame of frames) {
				this.room.clients.forEach((client: YGOProClient) => {
					client.sendMessageToClient(frame);
				});
			}

			return gz;
		} catch (err) {
			this.logger.error(String(err), { context: "sendAllEvrp" });

			return null;
		}
	}

	/** The `.yrp` file of one game and the STOC_REPLAY frame that carries it to the clients. */
	private buildReplay(
		index: number,
		duelRecord: DuelRecord,
	): { file: Uint8Array; payload: Buffer } | null {
		try {
			const replayData = duelRecord.toYrp(this.room);
			const replayMsg = new YGOProStocReplay().fromPartial({
				replay: replayData,
			});

			return { file: replayData.toYrp(), payload: Buffer.from(replayMsg.toFullPayload()) };
		} catch (err) {
			this.logger.error(String(err), { duelIndex: index });
			return null;
		}
	}

	private broadcastReplay(index: number, total: number, replayBuffer: Buffer): void {
		const hintMsg = new YGOProStocChat().fromPartial({
			player_type: ChatColor.LIGHTBLUE,
			msg: `#{replay_hint_part1}${index}#{replay_hint_part2}`,
		});
		const hintBuffer = Buffer.from(hintMsg.toFullPayload());

		this.room.clients.forEach((client: YGOProClient) => {
			client.sendMessageToClient(hintBuffer);
			client.sendMessageToClient(replayBuffer);
		});

		this.logger.info(`Sent replay ${index}/${total} (${replayBuffer.length} bytes)`);
	}

	private sendDuelEndAndDisconnect(): void {
		const duelEndBuffer = Buffer.from(new YGOProStocDuelEnd().toFullPayload());

		this.room.clients.forEach((client: YGOProClient) => {
			client.sendMessageToClient(duelEndBuffer);
			client.disconnectGracefully();
		});

		this.logger.info("Duel end sent and all clients closing gracefully");
	}

	private dispatchGameOverDomainEvent(): void {
		void this.eventBus.publish(
			GameOverDomainEvent.DOMAIN_EVENT,
			new GameOverDomainEvent({
				roomId: this.room.id,
				matchId: this.room.matchId,
				duelIds: [...this.room.duelIds],
				bestOf: this.room.bestOf,
				players: this.room.matchPlayersHistory,
				date: new Date(),
				banListHash: this.room.edoBanListHash,
				banListName: this.room.banListName ?? "N/A",
				ranked: this.room.ranked,
				...(this.room.reservedDuel && {
					reservationId: this.room.reservedDuel.id,
					duelWinReasons: this.room.duelWinReasons(),
				}),
				...(this.replayCapture && { replay: this.replayCapture }),
			}),
		);
	}

	private duelEventContext(): DuelEventContext {
		return {
			roomId: this.room.id,
			duelId: this.room.duelId,
			turn: this.room.turn,
			resolveTeam: (player: number) => this.resolveTeam(player),
		};
	}

	private publishLpEvent(
		kind: "duel.damage" | "duel.recover" | "duel.lp-cost",
		player: number,
		amount: number,
	): void {
		this.duelEvents.dispatch(
			kind,
			buildDamageDealt({ player, amount }, this.duelEventContext()),
			this.room,
		);
	}

	/**
	 * The room counter has already incremented when this pipeline's NEW_TURN
	 * middleware runs (ocgcore.ts registers increaseTurn first), so the current
	 * value is the number of the turn that just started.
	 */
	private publishTurnStart(player: number): void {
		this.duelEvents.dispatch(
			"duel.turn-start",
			buildTurnStarted({ player }, this.duelEventContext()),
			this.room,
		);
	}

	private resolveTeam(side: number): Team {
		return (this.room.isTag ? side : this.ocgCore.getSideTeam(side)) as Team;
	}

	private broadcastRoomUpdate(): void {
		this.roomListBroadcaster.broadcast({
			action: "UPDATE-ROOM",
			data: this.room.toRealTimePresentation(),
		});
	}

	private removeRoom(): void {
		this.finalizer.run(this.room);
	}
}
