import { FinishDuel, PlayerReconnector, SpectatorJoiner } from "../../RoomStatePorts";
import { edoproBanListCatalog } from "@edopro/ban-list/domain/EdoproBanListCatalog";
import { spawn } from "child_process";
import * as crypto from "crypto";
import EventEmitter from "events";
import { ChatColor } from "ygopro-msg-encode";
import { CoreMessages } from "src/edopro/messages/domain/CoreMessages";
import { DuelStartClientMessage } from "src/shared/messages/server-to-client/DuelStartClientMessage";
import { Team } from "src/shared/room/Team";

import { Logger } from "../../../../../shared/logger/domain/Logger";
import { createSystemChat } from "../../../../../shared/room/domain/chat/SystemChat";
import { ISocket } from "../../../../../shared/socket/domain/ISocket";
import { decimalToBytesBuffer } from "../../../../../utils";
import { Client } from "../../../../client/domain/Client";
import { UpdateDeckMessageParser } from "../../../../deck/domain/UpdateDeckMessageSizeCalculator";
import { JoinGameMessage } from "../../../../messages/client-to-server/JoinGameMessage";
import { PlayerInfoMessage } from "@shared/messages/client-to-server/PlayerInfoMessage";
import { Commands } from "../../../../../shared/messages/Commands";
import { JSONMessageProcessor } from "../../../../messages/JSONMessageProcessor";
import { ClientMessage } from "../../../../../shared/messages/MessageProcessor";
import { ErrorMessages } from "../../../../messages/server-to-client/error-messages/ErrorMessages";
import { serializeCoreLaunchPayload } from "./serialize-core-launch-payload";
import { ErrorClientMessage } from "../../../../messages/server-to-client/ErrorClientMessage";
import { StartDuelClientMessage } from "../../../../messages/server-to-client/game-messages/StartDuelClientMessage";
import { TimeLimitClientMessage } from "../../../../messages/server-to-client/game-messages/TimeLimitClientMessage";
import { CatchUpClientMessage } from "../../../../messages/server-to-client/CatchUpClientMessage";
import { PlayerChangeClientMessage } from "../../../../messages/server-to-client/PlayerChangeClientMessage";
import { ReconnectionTokenIssuer } from "../../../../../shared/room/domain/reconnect/ReconnectionTokenIssuer";
import { findReconnectingPlayer } from "../../../../../shared/room/domain/findReconnectingPlayer";
import { DuelResourceMonitorHolder } from "../../../../../shared/metrics/domain/DuelResourceMonitorHolder";
import { ReconnectionAckMessage } from "../../../../../shared/messages/server-to-client/ReconnectionAckMessage";
import { DuelFinishReason } from "../../DuelFinishReason";
import { Room } from "../../Room";
import { EdoproRoomState } from "../../EdoproRoomState";
import { SkillHintMemory } from "../../SkillHintMemory";
import { ConfirmedCardsMemory } from "../../ConfirmedCardsMemory";
import { DuelTurnClientMessage } from "../../../../../shared/messages/server-to-client/DuelTurnClientMessage";
import { JoinGameClientMessage } from "../../../../messages/server-to-client/JoinGameClientMessage";
import { PlayerEnterClientMessage } from "../../../../../shared/messages/server-to-client/PlayerEnterClientMessage";
import { TypeChangeClientMessage } from "../../../../../shared/messages/server-to-client/TypeChangeClientMessage";
import { logReconnectAttempt } from "@shared/room/domain/reconnect/logReconnectAttempt";
import { redactSecret } from "@shared/logger/domain/redactSecret";

interface Message {
	type: string;
}

type CoreMessage = {
	data: string;
	receiver: number;
	all: boolean;
	except?: number;
	cacheable: boolean;
	position?: number;
};

type RawCoreMessage = {
	message: number;
	data: string;
	cacheable: boolean;
};

type TimeMessage = {
	team: number;
	time: number;
	cacheable: boolean;
};

type FieldMessage = {
	data: string;
	position: number;
	cacheable: boolean;
};

type ReconnectMessage = {
	position: number;
	team: number;
	cacheable: boolean;
};

type StartDuelMessage = {
	lp: number;
	playerDeckSize: number;
	playerExtraDeckSize: number;
	opponentDeckSize: number;
	opponentExtraDeckSize: number;
	header: number;
	type: number;
	cacheable: boolean;
};

type ReplayMessage = {
	data: string;
};

type FinishMessage = {
	reason: number;
	winner: number;
};

type SwapMessage = {
	team: number;
};

// Shared by both deck-mismatch checks in handleUpdateDeck below.
const RECONNECT_SAME_DECK_MESSAGE = "Reconnect with the same deck you were using in this match.";

const GAME_MESSAGE_HEADER = 0x01;
const GAME_MESSAGE = Buffer.from([GAME_MESSAGE_HEADER]);
/** MSG_NEW_TURN for player 0: the turn a duel opens with. */
const FIRST_TURN_MESSAGE = Buffer.from([0x28, 0x00]);

// Core messages that wait for a RESPONSE; mirrors Duel::does_message_required_answer in core/src/app/duel.cpp.
const ANSWER_REQUIRED_MESSAGES: ReadonlySet<number> = new Set([
	CoreMessages.MSG_SELECT_CARD,
	CoreMessages.MSG_SELECT_TRIBUTE,
	CoreMessages.MSG_SELECT_UNSELECT_CARD,
	CoreMessages.MSG_SELECT_BATTLECMD,
	CoreMessages.MSG_SELECT_IDLECMD,
	CoreMessages.MSG_SELECT_EFFECTYN,
	CoreMessages.MSG_SELECT_YESNO,
	CoreMessages.MSG_SELECT_OPTION,
	CoreMessages.MSG_SELECT_CHAIN,
	CoreMessages.MSG_SELECT_PLACE,
	CoreMessages.MSG_SELECT_DISFIELD,
	CoreMessages.MSG_SELECT_POSITION,
	CoreMessages.MSG_SORT_CARD,
	CoreMessages.MSG_SORT_CHAIN,
	CoreMessages.MSG_SELECT_COUNTER,
	CoreMessages.MSG_SELECT_SUM,
	CoreMessages.MSG_ROCK_PAPER_SCISSORS,
	CoreMessages.MSG_ANNOUNCE_RACE,
	CoreMessages.MSG_ANNOUNCE_ATTRIB,
	CoreMessages.MSG_ANNOUNCE_CARD,
	CoreMessages.MSG_ANNOUNCE_NUMBER,
	CoreMessages.MSG_ANNOUNCE_CARD_FILTER,
]);

export class DuelingState extends EdoproRoomState {
	private static readonly MAX_MESSAGES_PER_TICK = 1000;

	// Team of the duelist the core is waiting on. It stays set after a response because
	// the core re-sends the same prompt to the same team on MSG_RETRY.
	private awaitedResponderTeam: number | null = null;

	/** The core's latest new-turn message of this duel, or null before the first turn. */
	private lastTurnMessage: Buffer | null = null;

	private readonly skillHints = new SkillHintMemory<Client>();

	private readonly confirmedCards = new ConfirmedCardsMemory<Client>();

	/** Players back by token whom the core has not resynced yet: they are owed the turn number. */
	private readonly awaitingTurnNumber = new Set<Client>();

	constructor(
		eventEmitter: EventEmitter,
		private readonly logger: Logger,
		private readonly reconnect: PlayerReconnector,
		private readonly joinToDuelAsSpectator: SpectatorJoiner,
		private readonly room: Room,
		private readonly jsonMessageProcessor: JSONMessageProcessor,
		private readonly finishDuel: FinishDuel,
	) {
		super(eventEmitter);

		this.logger = logger.child({ file: "DuelingState" });

		this.handle();

		this.eventEmitter.on(
			"JOIN" as unknown as string,
			(message: ClientMessage, room: Room, socket: ISocket) =>
				this.handleJoin.bind(this)(message, room, socket),
		);

		this.eventEmitter.on(
			"EXPRESS_RECONNECT" as unknown as string,
			(message: ClientMessage, room: Room, socket: ISocket) =>
				this.handleExpressReconnect.bind(this)(message, room, socket),
		);

		this.eventEmitter.on(
			Commands.SURRENDER as unknown as string,
			(message: ClientMessage, _room: Room, client: Client) =>
				this.handleSurrender.bind(this)(message, client),
		);

		this.eventEmitter.on(
			Commands.RESPONSE as unknown as string,
			(message: ClientMessage, _room: Room, client: Client) =>
				this.handleResponse.bind(this)(message, client),
		);

		this.eventEmitter.on(
			Commands.READY as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handleReady.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.UPDATE_DECK as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handleUpdateDeck.bind(this)(message, room, client),
		);
	}

	private handleUpdateDeck(message: ClientMessage, room: Room, client: Client): void {
		client.logger.info("DuelingState: UPDATE_DECK");

		const parser = new UpdateDeckMessageParser(message.data);
		const [mainDeck, sideDeck] = parser.getDeck();
		const completeIncomingDeck = [...mainDeck, ...sideDeck];
		const completeCurrentDeck = [
			...client.deck.main,
			...client.deck.side,
			...client.deck.extra,
		].map((item) => Number(item.code));

		if (completeCurrentDeck.length !== completeIncomingDeck.length) {
			client.socket.send(createSystemChat(ChatColor.RED, RECONNECT_SAME_DECK_MESSAGE));
			const message = ErrorClientMessage.create(ErrorMessages.DECK_ERROR);
			client.socket.send(message);

			const status = (client.position << 4) | 0x0a;
			const playerChangeMessage = PlayerChangeClientMessage.create({ status });

			client.socket.send(playerChangeMessage);
			client.setCanReconnect(false);

			return;
		}

		if (!completeIncomingDeck.every((item) => completeCurrentDeck.includes(item))) {
			client.socket.send(createSystemChat(ChatColor.RED, RECONNECT_SAME_DECK_MESSAGE));

			const message = ErrorClientMessage.create(ErrorMessages.DECK_ERROR);
			client.socket.send(message);

			const status = (client.position << 4) | 0x0a;
			const playerChangeMessage = PlayerChangeClientMessage.create({ status });
			client.socket.send(playerChangeMessage);
			client.setCanReconnect(false);

			return;
		}

		client.setCanReconnect(true);
	}

	private handle(): void {
		this.room.prepareTurnOrder();

		const players = this.room.players.map((item: Client) => ({
			team: item.team,
			mainDeck: item.deck.main.map((card) => Number(card.code)),
			sideDeck: item.deck.side.map((card) => Number(card.code)),
			extraDeck: item.deck.extra.map((card) => Number(card.code)),
			turn: item.duelPosition,
		}));

		const seeds = this.generateSeeds();
		this.room.replay.setSeed(seeds);

		this.logger.info("Starting Duel");

		// The reconnection token is issued once per match, at match start
		// (WaitingState). It never changes mid-match: each reconnection re-sends
		// the same value.
		const core = spawn(
			`./core/CoreIntegrator`,
			[
				serializeCoreLaunchPayload({
					config: {
						startLp: this.room.startLp.toString(),
						seeds,
						flags: Number(this.room.duelFlag),
						lp: this.room.startLp,
						startingDrawCount: this.room.startHand,
						drawCountPerTurn: this.room.drawCount,
						firstToPlay: this.room.firstToPlay,
						timeLimit: this.room.timeLimit,
					},
					players,
				}),
			],
			{
				cwd: process.cwd(),
			},
		);

		this.room.setDuel(core);

		const resourceWatch = DuelResourceMonitorHolder.get().watchProcess(core.pid, {
			flow: "edopro",
			roomId: this.room.id,
			matchId: this.room.matchId,
			ranked: this.room.ranked,
		});

		core.stderr.on("data", (data: string) => {
			this.logger.error(data.toString(), { roomId: this.room.id });
		});

		core.on("exit", (code, signal) => {
			resourceWatch.end();
			this.logger.info(`Core exited`, { code, signal });
		});

		core.on("close", (code, signal) => {
			this.logger.info(`Core closed`, { code, signal });
		});

		core.on("error", (error) => {
			// A spawn failure emits "error" without "exit".
			resourceWatch.end();
			this.logger.info(`Core error`);
			this.logger.error(error.toString());
		});

		core.stdout.on("data", (data: Buffer) => {
			this.room.recordCppStdoutChunk(data.length);
			try {
				this.jsonMessageProcessor.read(data);
				this.processMessage();
			} catch (error) {
				this.room.recordCppParseError();
				const payload = this.jsonMessageProcessor.payload;
				this.logger.error(error as Error);
				this.logger.info(`data: ${data.toString("hex")}`);
				this.logger.info(`data: ${data.toString()}`);
				this.logger.info(`payload:data ${payload.data}`);
				this.logger.info(`payload:size ${payload.size}`);
				this.logger.info(
					`payload:buffer ${this.jsonMessageProcessor.currentBuffer.toString("hex")}`,
				);
				this.logger.info(`payload:buffer ${this.jsonMessageProcessor.currentBuffer.toString()}`);
				this.logger.info(`score: ${this.room.score}`);
			}
		});

		const banList = edoproBanListCatalog().findByHash(this.room.banListHash);
		this.room.createDuel(banList?.name ?? null);
		this.notifyDuelStart(this.room);
	}

	private processMessage(): void {
		let processedMessages = 0;

		while (
			processedMessages < DuelingState.MAX_MESSAGES_PER_TICK &&
			this.jsonMessageProcessor.isMessageReady()
		) {
			processedMessages++;
			this.jsonMessageProcessor.process();
			this.room.recordCppFrameProcessed();
			const payload = this.jsonMessageProcessor.payload;
			const message = JSON.parse(payload.data) as Message;

			if (message.type === "START") {
				this.handleCoreStart(message as unknown as StartDuelMessage);
			}

			if (message.type === "TIME") {
				this.handleCoreTime(message as unknown as TimeMessage);
			}

			if (message.type === "FIELD") {
				this.handleCoreField(message as unknown as FieldMessage);
			}

			if (message.type === "RECONNECT") {
				this.handleCoreReconnect(message as unknown as ReconnectMessage);
			}

			if (message.type === "MESSAGE") {
				this.handleCoreMessage(message as unknown as CoreMessage);
			}

			if (message.type === "MESSAGE_ALL") {
				this.handleCoreMessageAll(message as unknown as CoreMessage);
			}

			if (message.type === "MESSAGE_ALL_EXCEPT") {
				this.handleCoreMessageAllExcept(message as unknown as CoreMessage);
			}

			if (message.type === "CORE") {
				const _coreMessage = message as unknown as RawCoreMessage;

				if (_coreMessage.message === CoreMessages.MSG_NEW_PHASE) {
					this.room.setLastPhaseMessage(Buffer.from(_coreMessage.data, "hex"));
				}

				if (_coreMessage.message === CoreMessages.MSG_NEW_TURN) {
					this.lastTurnMessage = Buffer.from(_coreMessage.data, "hex");
				}

				this.processDuelMessage(
					_coreMessage.message,
					Buffer.from(_coreMessage.data, "hex"),
					this.room,
				);
			}

			if (message.type === "REPLAY") {
				this.handleCoreReplay(message as unknown as ReplayMessage);
			}

			if (message.type === "FINISH") {
				this.handleCoreFinish(message as unknown as FinishMessage);
			}

			if (message.type === "SWAP") {
				this.handleCoreSwap(message as unknown as SwapMessage);
			}
		}

		if (this.jsonMessageProcessor.isMessageReady()) {
			this.room.recordCppDeferredProcessTick();
			this.logger.info("Processing remaining core messages in next tick", {
				roomId: this.room.id,
				maxMessagesPerTick: DuelingState.MAX_MESSAGES_PER_TICK,
			});
			setImmediate(() => this.processMessage());
		}
	}

	private handleCoreReplay(message: ReplayMessage) {
		const data = Buffer.from(message.data, "hex");
		const payload = Buffer.concat([decimalToBytesBuffer(data.length, 2), data]);
		this.room.replay.addMessage(payload.subarray(3));
	}

	private handleCoreSwap(message: SwapMessage) {
		this.room.nextTurn(message.team);
	}

	private handleCoreReconnect(message: ReconnectMessage) {
		const _team = message.team;
		const position = message.position;

		const player = this.room.players.find((player) => player.position === position);

		if (!(player instanceof Client)) {
			return;
		}

		// Skip sending historical cache to avoid card duplication.
		// REFRESH_FIELD (called during express reconnect) provides the current state.
		/*
		if (player.cache) {
			player.sendMessage(player.cache);
		}
		*/

		const opponentTimeMessage = TimeLimitClientMessage.create({
			team: this.room.calculateTimeReceiver(Team.OPPONENT),
			timeLimit: this.room.getTime(Team.OPPONENT),
		});
		player.sendMessage(opponentTimeMessage);
		const playerTimeMessage = TimeLimitClientMessage.create({
			team: this.room.calculateTimeReceiver(Team.PLAYER),
			timeLimit: this.room.getTime(Team.PLAYER),
		});
		player.sendMessage(playerTimeMessage);

		player.sendMessage(Buffer.from("010030", "hex"));

		player.sendMessage(CatchUpClientMessage.create({ catchingUp: false }));

		// A Skill is in no zone, so the field snapshot does not bring it back.
		this.skillHints.framesFor(player).forEach((frame) => {
			player.sendMessage(frame);
		});

		// Only a client that rejoins by token knows this frame.
		if (this.awaitingTurnNumber.delete(player)) {
			player.sendMessage(DuelTurnClientMessage.create(this.room.turn));
		}

		// Re-send the same token so the client refreshes its stored session.
		player.clearReconnecting();
		player.sendMessage(ReconnectionTokenIssuer.resend(player, this.room.id));

		if (player.cache) {
			// The pending prompt hides the rival's cards; the confirmation before it showed them.
			this.confirmedCards.framesFor(player).forEach((frame) => {
				player.sendMessage(frame);
			});
			this.logger.info(`Sending last cached message to ${player.name} after reconnection`);
			player.sendMessage(player.cache);
		}
	}

	private handleCoreField(message: FieldMessage) {
		const data = Buffer.from(message.data, "hex");
		const payload = Buffer.concat([decimalToBytesBuffer(data.length, 2), data]);

		const player = this.room.players.find((player) => player.position === message.position);

		if (!(player instanceof Client)) {
			return;
		}

		player.sendMessage(payload);
		this.room.sendMessageToCpp(
			JSON.stringify({
				command: "REFRESH_FIELD",
				data: {
					position: player.position,
					team: player.team,
				},
			}),
		);
	}

	private handleCoreFinish(message: FinishMessage) {
		this.jsonMessageProcessor.clear();
		const reason = message.reason as DuelFinishReason;
		const winner = message.winner;

		if (this.room.isFinished()) {
			return;
		}

		this.room.sendMessageToCpp(
			JSON.stringify({
				command: "DESTROY_DUEL",
				data: {},
			}),
		);

		this.room.finished();
		void this.finishDuel({ reason, winner, room: this.room });
	}

	private handleCoreTime(payload: TimeMessage) {
		const message = TimeLimitClientMessage.create({
			team: this.room.calculateTimeReceiver(payload.team),
			timeLimit: payload.time,
		});

		this.room.resetTimer(payload.team, payload.time);

		this.room.players.forEach((client: Client) => {
			this.room.cacheTeamMessage(client.team, message, true, null);
			client.sendMessage(message);
		});

		this.room.spectators.forEach((client: Client) => {
			client.sendMessage(message);
		});
	}

	private handleCoreMessageAll(message: CoreMessage) {
		const data = Buffer.from(message.data, "hex");
		const payload = Buffer.concat([decimalToBytesBuffer(data.length, 2), data]);
		this.room.cacheTeamMessage(3, payload, true, null);
		[...this.room.players, ...this.room.spectators].forEach((client: Client) => {
			this.deliver(client, payload);
		});
	}

	/** Sends a core message to one client and keeps what a returning player must be sent again. */
	private deliver(client: Client | undefined, payload: Buffer): void {
		if (!client) {
			return;
		}
		client.sendMessage(payload);
		this.skillHints.note(client, payload);
		this.confirmedCards.note(client, payload);
	}

	private handleCoreMessageAllExcept(message: CoreMessage) {
		const data = Buffer.from(message.data, "hex");
		const payload = Buffer.concat([decimalToBytesBuffer(data.length, 2), data]);

		if (message.except !== undefined) {
			this.room.players.forEach((client: Client) => {
				if (!(client.team === message.except && client.inTurn)) {
					this.deliver(client, payload);
				}
			});

			this.room.cacheTeamMessage(3, payload, true, null);
		}
	}

	private handleCoreMessage(message: CoreMessage) {
		const data = Buffer.from(message.data, "hex");
		const payload = Buffer.concat([decimalToBytesBuffer(data.length, 2), data]);

		this.trackAwaitedResponder(message, data);

		if (message.cacheable) {
			this.room.cacheTeamMessage(message.receiver, payload, message.all, message.position ?? null);
		}

		if (message.position) {
			const player = [...this.room.players, ...this.room.spectators].find(
				(player: Client) => player.position === message.position,
			);

			this.deliver(<Client | undefined>player, payload);

			return;
		}

		if (message.except !== undefined) {
			this.room.players.forEach((client: Client) => {
				if (!(client.team === message.except && client.inTurn)) {
					this.deliver(client, payload);
				}
			});

			return;
		}

		if (message.all) {
			const data = Buffer.from(message.data, "hex");
			const payload = Buffer.concat([decimalToBytesBuffer(data.length, 2), data]);

			[...this.room.players, ...this.room.spectators].forEach((client: Client) => {
				if (client.team === message.receiver) {
					this.deliver(client, payload);
				}
			});

			return;
		}

		const player = [...this.room.players, ...this.room.spectators].find(
			(player: Client) => player.inTurn && player.team === message.receiver,
		);

		this.deliver(<Client | undefined>player, payload);
	}

	private handleCoreStart(message: StartDuelMessage): void {
		const playerGameMessage = StartDuelClientMessage.create({
			lp: this.room.startLp,
			team: this.room.firstToPlay ^ 0,
			playerMainDeckSize: message.playerDeckSize,
			playerExtraDeckSize: message.playerExtraDeckSize,
			opponentMainDeckSize: message.opponentDeckSize,
			opponentExtraDeckSize: message.opponentExtraDeckSize,
		});

		const opponentGameMessage = StartDuelClientMessage.create({
			lp: this.room.startLp,
			team: this.room.firstToPlay ^ 1,
			playerMainDeckSize: message.playerDeckSize,
			playerExtraDeckSize: message.playerExtraDeckSize,
			opponentMainDeckSize: message.opponentDeckSize,
			opponentExtraDeckSize: message.opponentExtraDeckSize,
		});

		const spectatorGameMessage = StartDuelClientMessage.create({
			lp: this.room.startLp,
			team: 0xf0 | this.room.firstToPlay,
			playerMainDeckSize: message.playerDeckSize,
			playerExtraDeckSize: message.playerExtraDeckSize,
			opponentMainDeckSize: message.opponentDeckSize,
			opponentExtraDeckSize: message.opponentExtraDeckSize,
		});

		this.room.replay.addMessage(playerGameMessage.subarray(3));
		this.room.cacheTeamMessage(3, spectatorGameMessage, true, null);

		this.room.setPlayerDecksSize(message.playerDeckSize, message.playerExtraDeckSize);
		this.room.setOpponentDecksSize(message.opponentDeckSize, message.opponentExtraDeckSize);

		this.room.players.forEach((client: Client) => {
			if (client.team === 0) {
				client.sendMessage(playerGameMessage);
			}
		});

		this.room.players.forEach((client: Client) => {
			if (client.team === 1) {
				client.sendMessage(opponentGameMessage);
			}
		});

		this.room.spectators.forEach((spectator: Client) => {
			spectator.sendMessage(spectatorGameMessage);
		});

		this.room.sendMessageToCpp(
			JSON.stringify({
				command: "SET_DECKS",
				data: {},
			}),
		);
	}

	private async handleExpressReconnect(
		message: ClientMessage,
		room: Room,
		socket: ISocket,
	): Promise<void> {
		this.logger.info("DUELING_STATE: EXPRESS_RECONNECT - START");
		const token = message.data.toString("utf8");
		this.logger.info(`DUELING_STATE: Token received: ${redactSecret(token)}`);

		const player = ReconnectionTokenIssuer.resolve(
			token,
			room.id,
			(client) => client instanceof Client,
		) as Client | null;
		if (!player) {
			this.logger.info(
				`DUELING_STATE: Player not found for token ${redactSecret(token)} or room mismatch`,
			);
			socket.send(ReconnectionAckMessage.failure());
			socket.destroy();
			return;
		}

		this.logger.info(`DUELING_STATE: Match found for player ${player.name}. Restoring session.`);

		// 1. Send success status
		socket.send(ReconnectionAckMessage.success());

		// 2. Perform the reconnection logic (similar to handleReady but without waiting for READY)
		player.setSocket(socket, room.players as Client[], room);
		player.reconnecting();
		player.setCanReconnect(true);
		this.awaitingTurnNumber.add(player);

		// The token replaced the join, so the room introduces itself here: its
		// settings, the player's seat and who sits in the others.
		player.sendMessage(JoinGameClientMessage.forRoom(room));
		player.sendMessage(
			TypeChangeClientMessage.create({ type: (Number(player.host) << 4) | player.position }),
		);
		room.players.forEach((seated) => {
			player.sendMessage(PlayerEnterClientMessage.create(seated.name, seated.position));
		});

		player.sendMessage(CatchUpClientMessage.create({ catchingUp: true }));

		player.sendMessage(DuelStartClientMessage.create());
		player.sendMessage(
			StartDuelClientMessage.create({
				lp: room.startLp,
				team: room.firstToPlay === player.team ? 0 : 1,
				playerMainDeckSize: room.playerMainDeckSize,
				playerExtraDeckSize: room.playerExtraDeckSize,
				opponentMainDeckSize: room.opponentMainDeckSize,
				opponentExtraDeckSize: room.opponentExtraDeckSize,
			}),
		);
		player.sendMessage(this.turnFrame());
		if (room.lastPhaseMessage) {
			player.sendMessage(Buffer.from(`040001${room.lastPhaseMessage.toString("hex")}`, "hex"));
		}

		// The core answers with the field snapshot; the refresh follows it (handleCoreField).
		this.room.sendMessageToCpp(
			JSON.stringify({
				command: "GET_FIELD",
				data: {
					position: player.position,
				},
			}),
		);

		this.logger.info("DUELING_STATE: EXPRESS_RECONNECT - COMPLETED");
	}

	/** Whose turn it is, as the core last said it; the first turn before it said any. */
	private turnFrame(): Buffer {
		const turn = this.lastTurnMessage ?? FIRST_TURN_MESSAGE;

		return Buffer.concat([decimalToBytesBuffer(turn.length + 1, 2), GAME_MESSAGE, turn]);
	}

	private handleReady(message: ClientMessage, room: Room, player: Client): void {
		player.logger.info("DUELING_STATE: READY");
		if (!player.isReconnecting || !player.canReconnect) {
			return;
		}

		player.sendMessage(DuelStartClientMessage.create());
		player.sendMessage(
			StartDuelClientMessage.create({
				lp: room.startLp,
				team: room.firstToPlay === player.team ? 0 : 1,
				playerMainDeckSize: room.playerMainDeckSize,
				playerExtraDeckSize: room.playerExtraDeckSize,
				opponentMainDeckSize: room.opponentMainDeckSize,
				opponentExtraDeckSize: room.opponentExtraDeckSize,
			}),
		);
		player.sendMessage(this.turnFrame());
		if (room.lastPhaseMessage) {
			player.sendMessage(Buffer.from(`040001${room.lastPhaseMessage.toString("hex")}`, "hex"));
		}
		room.sendMessageToCpp(
			JSON.stringify({
				command: "GET_FIELD",
				data: {
					position: player.position,
				},
			}),
		);
	}

	private async handleJoin(message: ClientMessage, room: Room, socket: ISocket): Promise<void> {
		this.logger.info("DUELING_STATE: JOIN");
		const playerInfoMessage = new PlayerInfoMessage(message.previousMessage, message.data.length);
		const joinMessage = new JoinGameMessage(message.data);
		if (room.password !== joinMessage.password) {
			socket.send(createSystemChat(ChatColor.RED, "Wrong password."));
			socket.send(ErrorClientMessage.create(ErrorMessages.JOIN_ERROR));
			socket.destroy();

			return;
		}
		// edopro seats never record a credential, so there is no seat identity to
		// bind here; ranked reconnects are account-gated afterwards by
		// Reconnect.run (CheckIfUseCanJoin).
		const reconnectingPlayer = findReconnectingPlayer({
			players: room.players,
			name: playerInfoMessage.name,
			remoteAddress: socket.remoteAddress,
			ranked: room.ranked,
			joinerUserId: null,
		});

		if (!(reconnectingPlayer instanceof Client)) {
			await this.joinToDuelAsSpectator.run(joinMessage, playerInfoMessage, socket, room);

			return;
		}

		logReconnectAttempt(this.logger, {
			path: "by-name",
			outcome: "matched",
			socket,
			client: reconnectingPlayer,
			identityChecked: false,
		});
		await this.reconnect.run(playerInfoMessage, reconnectingPlayer, joinMessage, socket, room);
	}

	private handleSurrender(_message: ClientMessage, player: Client): void {
		player.logger.info("DUELING_STATE: SURRENDER");
		this.jsonMessageProcessor.clear();
		if (this.room.isFinished()) {
			return;
		}

		this.room.finished();

		this.room.sendMessageToCpp(
			JSON.stringify({
				command: "DESTROY_DUEL",
				data: {},
			}),
		);

		void this.finishDuel({
			reason: DuelFinishReason.SURRENDERED,
			winner: Number(!player.team),
			room: this.room,
		});
	}

	private trackAwaitedResponder(message: CoreMessage, data: Buffer): void {
		if (data.length < 2 || data[0] !== GAME_MESSAGE_HEADER) {
			return;
		}

		if (ANSWER_REQUIRED_MESSAGES.has(data[1])) {
			this.awaitedResponderTeam = message.receiver;
		}
	}

	private isAwaitedResponder(player: Client): boolean {
		return (
			this.awaitedResponderTeam !== null &&
			!player.isSpectator &&
			player.inTurn &&
			player.team === this.awaitedResponderTeam
		);
	}

	private handleResponse(message: ClientMessage, player: Client): void {
		player.logger.info("DUELING_STATE: RESPONSE");

		if (!this.isAwaitedResponder(player)) {
			player.logger.info("DUELING_STATE: RESPONSE ignored, sender is not the awaited duelist", {
				team: player.team,
				awaitedTeam: this.awaitedResponderTeam,
			});
			return;
		}

		const data = message.data
			.toString("hex")
			.match(/.{1,2}/g)
			?.join("|");

		if (!data) {
			return;
		}

		this.confirmedCards.answered(player);
		this.room.replay.addResponse(data);
		this.room.stopTimer(player.team);

		this.room.sendMessageToCpp(
			JSON.stringify({
				command: "RESPONSE",
				data: {
					replier: player.team,
					message: data,
				},
			}),
		);
	}

	private generateSeeds(): bigint[] {
		const randomSeed1 = crypto.randomBytes(8).readBigUInt64LE();
		const randomSeed2 = crypto.randomBytes(8).readBigUInt64LE();
		const randomSeed3 = crypto.randomBytes(8).readBigUInt64LE();
		const randomSeed4 = crypto.randomBytes(8).readBigUInt64LE();

		return [randomSeed1, randomSeed2, randomSeed3, randomSeed4];
	}
}
