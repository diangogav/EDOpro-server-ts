import { DeckBuilder, PlayerAuthenticator } from "../../RoomStatePorts";
import { EventEmitter } from "stream";
import { AccountVerifier } from "@shared/user-profile/domain/AccountVerifier";
import { YgoClient } from "@shared/client/domain/YgoClient";
import {
	RANKED_REQUIRES_VERIFIED_ACCOUNT_MESSAGE,
	rankedRefusesAccount,
} from "@shared/user-profile/domain/VerifiedAccount";

import { ChatColor } from "ygopro-msg-encode";

import { config } from "../../../../../config";
import { Logger } from "../../../../../shared/logger/domain/Logger";
import { DuelStartClientMessage } from "../../../../../shared/messages/server-to-client/DuelStartClientMessage";
import { ISocket } from "../../../../../shared/socket/domain/ISocket";
import { Client } from "../../../../client/domain/Client";
import { UpdateDeckMessageParser } from "../../../../deck/domain/UpdateDeckMessageSizeCalculator";
import { JoinGameMessage } from "../../../../messages/client-to-server/JoinGameMessage";
import { PlayerInfoMessage } from "@shared/messages/client-to-server/PlayerInfoMessage";
import { Commands } from "../../../../../shared/messages/Commands";
import { ClientMessage } from "../../../../../shared/messages/MessageProcessor";
import { ErrorMessages } from "../../../../messages/server-to-client/error-messages/ErrorMessages";
import { ErrorClientMessage } from "../../../../messages/server-to-client/ErrorClientMessage";
import { JoinGameClientMessage } from "../../../../messages/server-to-client/JoinGameClientMessage";
import { RPSChooseClientMessage } from "../../../../messages/server-to-client/RPSChooseClientMessage";
import { roomCreationNotice } from "../../../../../shared/room/domain/chat/RoomCreationNotice";
import { createSystemChat } from "../../../../../shared/room/domain/chat/SystemChat";
import { ReconnectionTokenIssuer } from "../../../../../shared/room/domain/reconnect/ReconnectionTokenIssuer";
import { isNameTaken } from "../../../../../shared/room/domain/isNameTaken";
import { Room } from "../../Room";
import { EdoproRoomState } from "../../EdoproRoomState";

export class WaitingState extends EdoproRoomState {
	constructor(
		eventEmitter: EventEmitter,
		private readonly logger: Logger,
		private readonly authenticatePlayer: PlayerAuthenticator,
		private readonly deckCreator: DeckBuilder,
		private readonly accountVerifier: AccountVerifier,
	) {
		super(eventEmitter);
		this.logger = this.logger.child({ file: "WaitingState" });
		this.eventEmitter.on(
			"JOIN",
			(message: ClientMessage, room: Room, socket: ISocket) =>
				void this.handle.bind(this)(message, room, socket),
		);

		this.eventEmitter.on(
			Commands.UPDATE_DECK as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				void this.handleUpdateDeck.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.NOT_READY as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				void this.handleNotReady.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.READY as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handleReady.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.TRY_START as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.tryStartHandler.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.OBSERVER as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handleChangeToObserver.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.TO_DUEL as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handleToDuel.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.KICK as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handleKick.bind(this)(message, room, client),
		);
	}

	private handleKick(message: ClientMessage, room: Room, player: Client): void {
		room.mutex.runExclusive(() => {
			player.logger.info("WaitingState: KICK");

			if (!player.host || player.isSpectator) {
				return;
			}

			const positionKick = message.data.readInt8();
			const playerSelect = room.players.find((_client) => _client.position === positionKick);

			if (!(playerSelect instanceof Client)) {
				return;
			}

			if (playerSelect.host) {
				return;
			}

			playerSelect.logger.info("WaitingState: OBSERVER (KICK)");
			if (!playerSelect.isSpectator && !playerSelect.host) {
				room.playerToSpectatorUnsafe(playerSelect);
			}

			room.addKick(playerSelect);

			const banNotice = createSystemChat(
				ChatColor.YELLOW,
				`${playerSelect.name} is banned from this room and can only join as a spectator.`,
			);
			[...room.players, ...room.spectators].forEach((_client: Client) => {
				_client.sendMessage(banNotice);
			});
		});
	}

	private handleToDuel(_message: ClientMessage, room: Room, player: Client): void {
		room.mutex.runExclusive(() => {
			player.logger.info("WaitingState: TO_DUEL");
			const ips = player.socket.remoteAddress;
			if (player.isSpectator && !room.kick.find((kick) => kick.socket.remoteAddress === ips)) {
				if (room.ranked && player.id === null) {
					return;
				}

				room.spectatorToPlayerUnsafe(player);

				return;
			}

			if (!room.kick.find((kick) => kick.socket.remoteAddress === ips)) {
				room.movePlayerToAnotherCellUnsafe(player);
			}
		});
	}

	private tryStartHandler(_message: ClientMessage, room: Room, player: Client): void {
		room.mutex.runExclusive(() => {
			player.logger.info("WaitingState: TRY_START");

			// Multirole: only the host starts, with every duelist seated and ready.
			if (!player.host || !room.duelistsSeated || !room.allPlayersReady) {
				return;
			}

			const duelStartMessage = DuelStartClientMessage.create();
			room.players.forEach((client: Client) => {
				client.sendMessage(duelStartMessage);
			});

			room.spectators.forEach((client: Client) => {
				client.sendMessage(duelStartMessage);
			});

			const t0Client = room.players
				.filter((_client: Client) => _client.team === 0)
				.sort((a, b) => a.position - b.position)[0];
			const t1Client = room.players
				.filter((_client: Client) => _client.team === 1)
				.sort((a, b) => a.position - b.position)[0];

			const rpsChooseMessage = RPSChooseClientMessage.create();
			(t0Client as Client).sendMessage(rpsChooseMessage);
			(t1Client as Client).sendMessage(rpsChooseMessage);

			// Issue a per-player reconnection token at match start so every duel
			// phase (RPS, choosing order, dueling, side-decking) supports reconnect
			// by token. Reconnections re-send the same token, never re-issued per
			// game.
			room.players.forEach((client: Client) => {
				client.sendMessage(ReconnectionTokenIssuer.issue(client, room.id));
			});

			room.createMatchUnsafe();
			room.rpsUnsafe();
		});
	}

	private handleReady(_message: ClientMessage, room: Room, player: Client): void {
		room.mutex.runExclusive(() => {
			player.logger.info("WaitingState: READY");

			if (player.isUpdatingDeck) {
				player.saveReadyCommand(_message);

				return;
			}

			room.readyUnsafe(player);
		});
	}

	private handleChangeToObserver(_message: ClientMessage, room: Room, player: Client): void {
		room.mutex.runExclusive(() => {
			player.logger.info("WaitingState: OBSERVER");

			if (player.isSpectator) {
				return;
			}

			if (!player.host) {
				room.playerToSpectatorUnsafe(player);
			}
		});
	}

	private async handleUpdateDeck(
		message: ClientMessage,
		room: Room,
		player: Client,
	): Promise<void> {
		player.logger.info("WaitingState: UPDATE_DECK");

		player.updatingDeck();
		const parser = new UpdateDeckMessageParser(message.data);
		const [mainDeck, sideDeck] = parser.getDeck();
		const deck = await this.deckCreator.build({
			main: mainDeck,
			side: sideDeck,
			banListHash: room.banListHash,
			fromForeignCardPool: player.socket.bridgedFromYgopro === true,
		});

		const hasError = deck.validate({ contentChecked: room.shouldValidateDeck() });

		if (hasError) {
			player.sendMessage(hasError.buffer());

			room.notReadyUnsafe(player);

			return;
		}

		room.mutex.runExclusive(() => {
			room.setDecksToPlayerUnsafe(player.position, deck);
			player.deckUpdated();

			if (player.haveReadyCommand) {
				player.clearReadyCommand();
				room.readyUnsafe(player);
			}
		});
	}

	private handleNotReady(_message: ClientMessage, room: Room, player: Client): void {
		room.mutex.runExclusive(() => {
			player.logger.info("WaitingState: NOT_READY");

			room.notReadyUnsafe(player);
		});
	}

	private async handle(message: ClientMessage, room: Room, socket: ISocket): Promise<void> {
		this.logger.info("JOIN");

		const playerInfoMessage = new PlayerInfoMessage(message.previousMessage, message.data.length);
		if (isNameTaken(room.players, playerInfoMessage.name)) {
			this.sendExistingPlayerErrorMessage(playerInfoMessage, socket);

			return;
		}

		const joinGameMessage = new JoinGameMessage(message.data);

		await room.mutex.runExclusive(async () => {
			let userId: string | null = null;

			if (room.ranked) {
				const user = await this.authenticatePlayer.run(playerInfoMessage, socket);

				if (!user) {
					socket.send(ErrorClientMessage.create(ErrorMessages.JOIN_ERROR));

					return;
				}

				if (
					rankedRefusesAccount(user, {
						required: config.verifiedAccount.rankedRequired,
						cutoff: config.verifiedAccount.cutoff,
					})
				) {
					socket.send(createSystemChat(ChatColor.RED, RANKED_REQUIRES_VERIFIED_ACCOUNT_MESSAGE));
					socket.send(ErrorClientMessage.create(ErrorMessages.JOIN_ERROR));

					return;
				}

				userId = user.id;
			}

			const player = room.calculatePlaceUnsafe()
				? room.createPlayerUnsafe(socket, playerInfoMessage.name, userId)
				: null;

			if (!player) {
				if (room.createdByServer && socket.bridgedFromYgopro === true) {
					this.turnAwaySeatless(socket);

					return;
				}

				const spectator = room.createSpectatorUnsafe(socket, playerInfoMessage.name, userId);
				this.startAccountVerification(spectator, userId, socket, playerInfoMessage);
				socket.send(JoinGameClientMessage.createFromRoom(joinGameMessage, room));
				room.addSpectatorUnsafe(spectator);
				room.notifyToAllLobbyClients(spectator);
				room.sendSpectatorCount({ enqueue: false });

				return;
			}

			this.startAccountVerification(player, userId, socket, playerInfoMessage);
			socket.send(JoinGameClientMessage.createFromRoom(joinGameMessage, room));
			room.addPlayerUnsafe(player);

			// A room the server opened has no CREATE_GAME to answer with the notice.
			if (room.createdByServer && player.host) {
				socket.send(
					roomCreationNotice({ ranked: room.ranked, rankingEnabled: config.ranking.enabled }),
				);
			}
		});
	}

	/**
	 * Leaves the pending answer on the client without waiting for it, so the
	 * join never holds the room on the database. A casual player's id stays
	 * null: the verification is only an answer, never an identity. A socket
	 * bridged from the YGOPro server brings the account its ticket proved.
	 */
	private startAccountVerification(
		client: YgoClient,
		userId: string | null,
		socket: ISocket,
		playerInfo: PlayerInfoMessage,
	): void {
		client.setAccountVerification(
			this.accountVerifier
				.verify({ userId: userId ?? socket.resolvedUserId ?? null, playerInfo })
				.catch(() => false),
		);
	}

	/**
	 * A room the server opened is found by name, so a joiner can lose its last
	 * seat to another one. A client of the YGOPro server cannot watch an EDOPro
	 * duel: it is told the room is full and let go, not left in the stands.
	 */
	private turnAwaySeatless(socket: ISocket): void {
		socket.send(createSystemChat(ChatColor.RED, "This room just filled up. Try again."));
		socket.send(ErrorClientMessage.create(ErrorMessages.JOIN_ERROR));
		socket.close();
	}
}
