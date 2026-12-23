import { EventEmitter } from "stream";
import { randomUUID as uuidv4 } from "crypto";
import { config } from "src/config";
import { UserAuth } from "src/shared/user-auth/application/UserAuth";
import { UserProfile } from "src/shared/user-profile/domain/UserProfile";
import { Commands } from "../shared/messages/Commands";
import { MessageEmitter } from "@shared/messages/MessageEmitter";
import { ExpressReconnectHandler } from "../shared/room/application/reconnect/ExpressReconnectHandler";
import RoomList from "../edopro/room/infrastructure/RoomList";
import { Client } from "../edopro/client/domain/Client";
import { GameCreatorHandler } from "../edopro/room/application/GameCreatorHandler";
import { JoinHandler } from "../edopro/room/application/JoinHandler";
import { frameForLog } from "@shared/logger/domain/frameForLog";
import { Logger } from "../shared/logger/domain/Logger";
import { createDisconnectHandler } from "src/bootstrap/disconnectHandler";
import { RoomFinder } from "../shared/room/application/RoomFinder";
import { ISocket } from "../shared/socket/domain/ISocket";
import { CheckIfUseCanJoin } from "@edopro/room/application/CheckIfUserCanJoin";
import { closeContext } from "./closeContext";

export class SocketConnectionHandler {
	constructor(
		private readonly logger: Logger,
		private readonly roomFinder: RoomFinder,
		private readonly userAuth: UserAuth,
		private readonly checkIfUserCanJoin: CheckIfUseCanJoin,
	) {}

	handle(socket: ISocket): void {
		const eventEmitter = new EventEmitter();
		socket.id = uuidv4();

		const connectionLogger = this.logger.child({
			file: "SocketConnectionHandler",
			socketId: socket.id,
			remoteAddress: socket.remoteAddress,
		});

		connectionLogger.info("Client connected");

		// Each handler subscribes to every later frame of its command, so one per connection.
		let gameCreator: GameCreatorHandler | null = null;
		const createGameListener = () => {
			gameCreator ??= new GameCreatorHandler(eventEmitter, connectionLogger, socket, this.userAuth);
		};

		let joinHandler: JoinHandler | null = null;
		const joinGameListener = () => {
			joinHandler ??= new JoinHandler(
				eventEmitter,
				connectionLogger,
				socket,
				this.checkIfUserCanJoin,
				this.roomFinder,
			);
		};

		new ExpressReconnectHandler(
			eventEmitter,
			connectionLogger,
			socket,
			(roomId) => RoomList.getRooms().find((room) => room.id === roomId),
			(client) => client instanceof Client,
		);

		const messageEmitter = new MessageEmitter(
			connectionLogger,
			eventEmitter,
			createGameListener,
			joinGameListener,
		);

		socket.onMessage((data: Buffer) => {
			connectionLogger.debug(`roomId: ${socket.roomId} - Incoming message: ${frameForLog(data)}`);

			if (data.length >= 3) {
				const command = data.readUInt8(2);
				if (command === Commands.PING) {
					const pongResponse = Buffer.alloc(data.length);
					data.copy(pongResponse);
					pongResponse.writeUInt8(0xfe, 2);
					socket.send(pongResponse);
					return;
				}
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
	}
}
