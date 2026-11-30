import { PlayerReconnector, SpectatorJoiner } from "../../RoomStatePorts";
import EventEmitter from "events";

import { Logger } from "../../../../../shared/logger/domain/Logger";
import { DuelStartClientMessage } from "../../../../../shared/messages/server-to-client/DuelStartClientMessage";
import { ISocket } from "../../../../../shared/socket/domain/ISocket";
import { Client } from "../../../../client/domain/Client";
import { JoinGameMessage } from "../../../../messages/client-to-server/JoinGameMessage";
import { PlayerInfoMessage } from "@shared/messages/client-to-server/PlayerInfoMessage";
import { Commands } from "../../../../../shared/messages/Commands";
import { ClientMessage } from "../../../../../shared/messages/MessageProcessor";
import { ChooseOrderClientMessage } from "../../../../messages/server-to-client/ChooseOrderClientMessage";
import { Room } from "../../Room";
import { EdoproRoomState } from "../../EdoproRoomState";
import { ReconnectionTokenIssuer } from "../../../../../shared/room/domain/reconnect/ReconnectionTokenIssuer";
import { findReconnectingPlayer } from "../../../../../shared/room/domain/findReconnectingPlayer";
import { ReconnectionAckMessage } from "../../../../../shared/messages/server-to-client/ReconnectionAckMessage";
import { logReconnectAttempt } from "@shared/room/domain/reconnect/logReconnectAttempt";
import { redactSecret } from "@shared/logger/domain/redactSecret";

export class ChossingOrderState extends EdoproRoomState {
	constructor(
		eventEmitter: EventEmitter,
		private readonly logger: Logger,
		private readonly reconnect: PlayerReconnector,
		private readonly joinToDuelAsSpectator: SpectatorJoiner,
	) {
		super(eventEmitter);

		this.logger = logger.child({ file: "ChossingOrderState" });

		this.eventEmitter.on(
			"JOIN" as unknown as string,
			(message: ClientMessage, room: Room, socket: ISocket) =>
				this.handleJoin.bind(this)(message, room, socket),
		);

		this.eventEmitter.on(
			Commands.READY as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handleReady.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			Commands.TURN_CHOICE as unknown as string,
			(message: ClientMessage, room: Room, client: Client) =>
				this.handle.bind(this)(message, room, client),
		);

		this.eventEmitter.on(
			"EXPRESS_RECONNECT" as unknown as string,
			(message: ClientMessage, room: Room, socket: ISocket) =>
				this.handleExpressReconnect.bind(this)(message, room, socket),
		);
	}

	private handleExpressReconnect(message: ClientMessage, room: Room, socket: ISocket): void {
		this.logger.info("CHOSSING_ORDER: EXPRESS_RECONNECT");
		const token = message.data.toString("utf8");

		const player = ReconnectionTokenIssuer.resolve(
			token,
			room.id,
			(client) => client instanceof Client,
		) as Client | null;
		if (!player) {
			this.logger.info(`CHOSSING_ORDER: no player for token ${redactSecret(token)}`);
			socket.send(ReconnectionAckMessage.failure());
			socket.destroy();
			return;
		}

		player.setSocket(socket, room.players as Client[], room);
		player.reconnecting();
		socket.send(ReconnectionAckMessage.success());

		// Re-sync mirrors the name-match reconnect for this phase (handleReady).
		player.sendMessage(DuelStartClientMessage.create());
		if (room.clientWhoChoosesTurn.position === player.position) {
			player.sendMessage(ChooseOrderClientMessage.create());
		}

		// Re-send the same token so the client refreshes its stored session.
		player.sendMessage(ReconnectionTokenIssuer.resend(player, room.id));
		player.clearReconnecting();
	}

	private handle(message: ClientMessage, room: Room, player: Client): void {
		player.logger.info("CHOSSING_ORDER: TURN_CHOICE");

		// Multirole: only the turn chooser decides. Compared by seat, as the
		// rest of this state does: a reconnection replaces the client object.
		const chooser = room.clientWhoChoosesTurn;
		if (!chooser || chooser.position !== player.position) {
			player.logger.warn(
				"CHOSSING_ORDER: ignoring a turn choice from a player who does not choose",
			);
			return;
		}

		const turn = message.data.readInt8();
		const team = (<Client | undefined>room.players.find((client) => client === player))?.team;

		if ((team === 0 && turn === 0) || (team === 1 && turn === 1)) {
			room.setFirstToPlay(1);
			room.dueling();

			return;
		}

		room.setFirstToPlay(0);
		room.dueling();
	}

	private handleReady(message: ClientMessage, room: Room, player: Client): void {
		player.logger.info("CHOSSING_ORDER: READY");

		if (!player.isReconnecting) {
			return;
		}

		player.sendMessage(DuelStartClientMessage.create());

		if (room.clientWhoChoosesTurn.position === player.position) {
			const message = ChooseOrderClientMessage.create();
			room.clientWhoChoosesTurn.socket.send(message);
		}

		player.clearReconnecting();
	}

	private async handleJoin(message: ClientMessage, room: Room, socket: ISocket): Promise<void> {
		this.logger.info("CHOSSING_ORDER: JOIN");
		const playerInfoMessage = new PlayerInfoMessage(message.previousMessage, message.data.length);
		const joinMessage = new JoinGameMessage(message.data);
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
}
