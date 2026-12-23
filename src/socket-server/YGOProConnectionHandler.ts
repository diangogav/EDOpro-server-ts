import { randomUUID as uuidv4 } from "crypto";
import { EventEmitter } from "stream";

import { frameForLog } from "@shared/logger/domain/frameForLog";
import { Logger } from "@shared/logger/domain/Logger";
import { Commands } from "@shared/messages/Commands";
import { createDisconnectHandler } from "src/bootstrap/disconnectHandler";
import { RoomFinder } from "@shared/room/application/RoomFinder";
import { AccountResumeHandler } from "@shared/room/application/reconnect/AccountResumeHandler";
import { ExpressReconnectHandler } from "@shared/room/application/reconnect/ExpressReconnectHandler";
import { ISocket } from "@shared/socket/domain/ISocket";
import { YGOProGameCreatorHandler } from "@ygopro/room/application/YGOProGameCreatorHandler";
import { YGOProJoinHandler } from "@ygopro/room/application/YGOProJoinHandler";
import { YGOProMessageRepository } from "@ygopro/room/infrastructure/YGOProMessageRepository";
import { MatchmakingConnectionFactory } from "@ygopro/matchmaking/application/MatchmakingConnectionFactory";

import { MessageEmitter } from "@shared/messages/MessageEmitter";
import { ygoproReconnectRoute } from "./YGOProReconnectRoute";
import { closeContext } from "./closeContext";

/** No-op default: a socket server that never received a real factory (e.g. a
 * unit test constructing this handler directly) simply never wires matchmaking. */
const noopMatchmakingConnectionFactory: MatchmakingConnectionFactory = () => {
	/* intentionally empty */
};

export interface YGOProConnectionOptions {
	/** Resolves once identity/authorization for this connection is settled;
	 * resolving `false` leaves the connection gated forever (the caller is
	 * expected to close the socket in that case). Absent on a connection with
	 * no such gate, in which case the pump starts immediately. */
	authenticate?: () => Promise<boolean>;
	/** Runs on every inbound frame, before the pump waits on `authenticate`. */
	onInboundFrame?: () => void;
}

export class YGOProConnectionHandler {
	constructor(
		private readonly logger: Logger,
		private readonly roomFinder: RoomFinder,
		private readonly matchmakingConnectionFactory: MatchmakingConnectionFactory = noopMatchmakingConnectionFactory,
	) {}

	public handle(socket: ISocket, options: YGOProConnectionOptions = {}): void {
		const eventEmitter = new EventEmitter();
		const messageRepository = new YGOProMessageRepository();

		socket.id = uuidv4();

		const connectionLogger = this.logger.child({
			file: "YGOProConnectionHandler",
			socketId: socket.id,
			remoteAddress: socket.remoteAddress,
		});

		connectionLogger.info("Client connected");

		// Each handler subscribes to every later frame of its command, so one per connection.
		let gameCreator: YGOProGameCreatorHandler | null = null;
		const createGameListener = (): void => {
			gameCreator ??= new YGOProGameCreatorHandler(
				eventEmitter,
				connectionLogger,
				messageRepository,
			);
		};
		let joinHandler: YGOProJoinHandler | null = null;
		const joinGameListener = (): void => {
			joinHandler ??= new YGOProJoinHandler(
				eventEmitter,
				connectionLogger,
				socket,
				messageRepository,
			);
		};

		new ExpressReconnectHandler(
			eventEmitter,
			connectionLogger,
			socket,
			ygoproReconnectRoute.roomOf,
			ygoproReconnectRoute.owns,
			ygoproReconnectRoute.socketFor,
		);
		new AccountResumeHandler(eventEmitter, connectionLogger, socket, ygoproReconnectRoute);

		const messageEmitter = new MessageEmitter(
			connectionLogger,
			eventEmitter,
			createGameListener,
			joinGameListener,
		);

		// Subscribes the matchmaking opcodes on this connection's emitter (D25).
		// Safe before the ready gate: dispatch to `messageEmitter.handleMessage`
		// is itself gated below, so nothing reaches these listeners early.
		this.matchmakingConnectionFactory(socket, eventEmitter);

		let resolveReady!: () => void;
		const ready = new Promise<void>((resolve) => {
			resolveReady = resolve;
		});

		socket.onMessage(async (data: Buffer) => {
			options.onInboundFrame?.();
			connectionLogger.debug(`Incoming message: ${frameForLog(data)}`);
			await ready;

			if (data.length >= 3 && data.readUInt8(2) === Commands.PING) {
				const pongResponse = Buffer.alloc(data.length);
				data.copy(pongResponse);
				pongResponse.writeUInt8(Commands.PONG, 2);
				socket.send(pongResponse);
				return;
			}

			messageEmitter.handleMessage(data);
		});

		socket.onClose(() => {
			connectionLogger.info(
				`roomId: ${socket.roomId} - client disconnected`,
				closeContext(socket.closeInfo),
			);
			const disconnectHandler = createDisconnectHandler(socket, this.roomFinder, connectionLogger);
			disconnectHandler.run();
		});

		if (options.authenticate) {
			void options.authenticate().then((proceed) => {
				if (proceed) {
					resolveReady();
				}
			});
			return;
		}

		resolveReady();
	}
}
