import { EventEmitter } from "stream";
import { ChatColor, YGOProStocChat } from "ygopro-msg-encode";
import { Logger } from "@shared/logger/domain/Logger";
import { PlayerAuthenticator } from "../../RoomStatePorts";
import { DeckCreator } from "@edopro/deck/application/DeckCreator";
import { WaitingState } from "./WaitingState";
import { Room } from "@edopro/room/domain/Room";
import { Client } from "@edopro/client/domain/Client";
import { ISocket } from "@shared/socket/domain/ISocket";
import { ClientMessage } from "@shared/messages/MessageProcessor";
import { DuelStartClientMessage } from "@shared/messages/server-to-client/DuelStartClientMessage";
import { Commands } from "@shared/messages/Commands";
import { ErrorMessages } from "@edopro/messages/server-to-client/error-messages/ErrorMessages";
import { ErrorClientMessage } from "@edopro/messages/server-to-client/ErrorClientMessage";
import { config } from "../../../../../config";
import { UserProfileMother } from "@test-support/mothers/user-profile/UserProfileMother";

jest.mock("@shared/logger/domain/Logger");
jest.mock("@shared/user-auth/application/UserAuth");
jest.mock("@edopro/deck/application/DeckCreator");
jest.mock("@edopro/room/domain/Room");
jest.mock("@edopro/client/domain/Client");
jest.mock("@shared/messages/server-to-client/DuelStartClientMessage");

describe("WaitingState", () => {
	let state: WaitingState;
	let mockEmitter: EventEmitter;
	let mockLogger: jest.Mocked<Logger>;
	let mockAuthenticatePlayer: jest.Mocked<PlayerAuthenticator>;
	let mockDeckCreator: jest.Mocked<DeckCreator>;
	let mockRoom: jest.Mocked<Room>;
	let mockClient: jest.Mocked<Client>;
	let mockSocket: jest.Mocked<ISocket>;
	let accountVerifier: { verify: jest.Mock };
	let verification: Promise<boolean>;

	beforeEach(() => {
		mockEmitter = new EventEmitter();
		mockLogger = {
			child: jest.fn().mockReturnThis(),
			info: jest.fn(),
		} as unknown as jest.Mocked<Logger>;

		mockAuthenticatePlayer = {} as unknown as jest.Mocked<PlayerAuthenticator>;
		mockDeckCreator = {
			build: jest.fn(),
		} as unknown as jest.Mocked<DeckCreator>;

		mockSocket = {
			send: jest.fn(),
			remoteAddress: "127.0.0.1",
		} as unknown as jest.Mocked<ISocket>;

		mockRoom = {
			mutex: {
				runExclusive: jest.fn((cb) => cb()),
			},
			players: [],
			spectators: [],
			addKick: jest.fn(),
			playerToSpectatorUnsafe: jest.fn(),
			spectatorToPlayerUnsafe: jest.fn(),
			movePlayerToAnotherCellUnsafe: jest.fn(),
			allPlayersReady: false,
			readyUnsafe: jest.fn(),
			notReadyUnsafe: jest.fn(),
			shouldValidateDeck: jest.fn().mockReturnValue(true),
			createMatchUnsafe: jest.fn(),
			rpsUnsafe: jest.fn(),
			setDecksToPlayerUnsafe: jest.fn(),
			banListHash: 123,
			kick: [],
			addPlayerUnsafe: jest.fn(),
			addSpectatorUnsafe: jest.fn(),
			notifyToAllLobbyClients: jest.fn(),
			sendSpectatorCount: jest.fn(),
			deckRules: {
				rule: 0,
				mainMin: 40,
				mainMax: 60,
				extraMin: 0,
				extraMax: 15,
				sideMin: 0,
				sideMax: 15,
				maxDeckPoints: 100,
			},
		} as unknown as jest.Mocked<Room>;

		mockClient = new Client({} as any) as jest.Mocked<Client>;
		Object.assign(mockClient, {
			logger: mockLogger,
			sendMessage: jest.fn(),
			isSpectator: false,
			host: false,
			name: "TestPlayer",
			socket: { remoteAddress: "127.0.0.1" },
			isUpdatingDeck: false,
			saveReadyCommand: jest.fn(),
			updatingDeck: jest.fn(),
			deckUpdated: jest.fn(),
			haveReadyCommand: false,
			clearReadyCommand: jest.fn(),
		});

		verification = Promise.resolve(true);
		accountVerifier = { verify: jest.fn().mockReturnValue(verification) };
		state = new WaitingState(
			mockEmitter,
			mockLogger,
			mockAuthenticatePlayer,
			mockDeckCreator,
			accountVerifier,
		);
	});

	it("should handle KICK command", () => {
		const kickPos = 1;
		const message = {
			data: Buffer.from([kickPos]),
		} as ClientMessage;

		const kickedClient = new Client({} as any) as jest.Mocked<Client>;
		Object.assign(kickedClient, {
			...mockClient,
			position: kickPos,
			isSpectator: false,
			host: false,
			name: "Kicked",
		});

		const spectator = new Client({} as any) as jest.Mocked<Client>;
		Object.assign(spectator, { sendMessage: jest.fn() });

		Object.defineProperty(mockRoom, "players", { value: [kickedClient] });
		Object.defineProperty(mockRoom, "spectators", { value: [spectator] });

		Object.assign(mockClient, { host: true });

		mockEmitter.emit(Commands.KICK as unknown as string, message, mockRoom, mockClient);

		expect(mockRoom.playerToSpectatorUnsafe).toHaveBeenCalledWith(kickedClient);
		expect(mockRoom.addKick).toHaveBeenCalledWith(kickedClient);

		// One YELLOW STOC_CHAT send per room client — not two identical
		// send loops (players, then spectators separately).
		const expectedFrame = Buffer.from(
			new YGOProStocChat()
				.fromPartial({
					player_type: ChatColor.YELLOW,
					msg: "Kicked is banned from this room and can only join as a spectator.",
				})
				.toFullPayload(),
		);
		expect(kickedClient.sendMessage).toHaveBeenCalledWith(expectedFrame);
		expect(kickedClient.sendMessage).toHaveBeenCalledTimes(1);
		expect(spectator.sendMessage).toHaveBeenCalledWith(expectedFrame);
		expect(spectator.sendMessage).toHaveBeenCalledTimes(1);
	});

	it("should handle TO_DUEL command (spectator to player)", () => {
		const message = {} as ClientMessage;
		Object.defineProperty(mockClient, "isSpectator", { value: true });

		mockEmitter.emit(Commands.TO_DUEL as unknown as string, message, mockRoom, mockClient);

		expect(mockRoom.spectatorToPlayerUnsafe).toHaveBeenCalledWith(mockClient);
	});

	it("should handle TO_DUEL command (move cell)", () => {
		const message = {} as ClientMessage;
		Object.defineProperty(mockClient, "isSpectator", { value: false });

		mockEmitter.emit(Commands.TO_DUEL as unknown as string, message, mockRoom, mockClient);

		expect(mockRoom.movePlayerToAnotherCellUnsafe).toHaveBeenCalledWith(mockClient);
	});

	it("should handle READY command", () => {
		const message = {} as ClientMessage;

		mockEmitter.emit(Commands.READY as unknown as string, message, mockRoom, mockClient);

		expect(mockRoom.readyUnsafe).toHaveBeenCalledWith(mockClient);
	});

	it("should handle READY command while updating deck", () => {
		const message = {} as ClientMessage;
		Object.defineProperty(mockClient, "isUpdatingDeck", { value: true });

		mockEmitter.emit(Commands.READY as unknown as string, message, mockRoom, mockClient);

		expect(mockClient.saveReadyCommand).toHaveBeenCalledWith(message);
		expect(mockRoom.readyUnsafe).not.toHaveBeenCalled();
	});

	it("should handle NOT_READY command", () => {
		const message = {} as ClientMessage;

		mockEmitter.emit(Commands.NOT_READY as unknown as string, message, mockRoom, mockClient);

		expect(mockRoom.notReadyUnsafe).toHaveBeenCalledWith(mockClient);
	});

	it("should handle OBSERVER command", () => {
		const message = {} as ClientMessage;
		Object.defineProperty(mockClient, "isSpectator", { value: false });
		Object.defineProperty(mockClient, "host", { value: false });

		mockEmitter.emit(Commands.OBSERVER as unknown as string, message, mockRoom, mockClient);

		expect(mockRoom.playerToSpectatorUnsafe).toHaveBeenCalledWith(mockClient);
	});

	it("should handle TRY_START command", () => {
		const message = {} as ClientMessage;
		Object.defineProperty(mockRoom, "allPlayersReady", { value: true });
		Object.defineProperty(mockRoom, "duelistsSeated", { value: true });
		Object.assign(mockClient, { host: true });

		// Setup clients for teams
		const t0 = new Client({} as any) as jest.Mocked<Client>;
		Object.assign(t0, { ...mockClient, team: 0, position: 0 });

		const t1 = new Client({} as any) as jest.Mocked<Client>;
		Object.assign(t1, { ...mockClient, team: 1, position: 1 });

		Object.defineProperty(mockRoom, "players", { value: [t0, t1] });

		mockEmitter.emit(Commands.TRY_START as unknown as string, message, mockRoom, mockClient);

		expect(mockRoom.createMatchUnsafe).toHaveBeenCalled();
		expect(mockRoom.rpsUnsafe).toHaveBeenCalled();
		expect(t0.sendMessage).toHaveBeenCalled(); // DuelStart, RPSChoose
	});

	it("ignores TRY_START from a player who is not the host", () => {
		Object.defineProperty(mockRoom, "allPlayersReady", { value: true });
		Object.defineProperty(mockRoom, "duelistsSeated", { value: true });
		Object.assign(mockClient, { host: false });

		mockEmitter.emit(
			Commands.TRY_START as unknown as string,
			{} as ClientMessage,
			mockRoom,
			mockClient,
		);

		expect(mockRoom.createMatchUnsafe).not.toHaveBeenCalled();
	});

	it("ignores TRY_START while a duelist seat is empty", () => {
		Object.defineProperty(mockRoom, "allPlayersReady", { value: true });
		Object.defineProperty(mockRoom, "duelistsSeated", { value: false });
		Object.assign(mockClient, { host: true });

		mockEmitter.emit(
			Commands.TRY_START as unknown as string,
			{} as ClientMessage,
			mockRoom,
			mockClient,
		);

		expect(mockRoom.createMatchUnsafe).not.toHaveBeenCalled();
	});

	it("should handle UPDATE_DECK command", async () => {
		const message = {
			data: Buffer.alloc(10), // Mock data
		} as ClientMessage;

		// Mock deck creator response
		const mockDeck = {
			validate: jest.fn().mockReturnValue(null),
		};
		mockDeckCreator.build.mockResolvedValue(mockDeck as any);

		// We need to wait for the async handler
		const handlerPromise = new Promise<void>((resolve) => {
			// We can't easily hook into the void return of the event handler.
			// But since we are calling emit, it runs synchronously or we can await if it returns promise?
			// The event emitter listener is: (message, room, client) => void this.handleUpdateDeck.bind(this)(...)
			// It returns void, so we can't await it directly via emit.
			// However, since handleUpdateDeck is async, we can mock it? No we are testing it.
			// We can assume DeckCreator.build is awaited.
			resolve();
		});

		mockEmitter.emit(Commands.UPDATE_DECK as unknown as string, message, mockRoom, mockClient);

		// Since the handler is async and not awaited by emitter, we need to wait a bit or flush promises.
		await new Promise(process.nextTick);

		expect(mockDeckCreator.build).toHaveBeenCalled();
		expect(mockDeck.validate).toHaveBeenCalled();
		expect(mockRoom.setDecksToPlayerUnsafe).toHaveBeenCalled();
		expect(mockClient.deckUpdated).toHaveBeenCalled();
	});

	it.each([
		true,
		false,
	])("validates the deck with content checked = %s as the room does", async (contentChecked) => {
		const validate = jest.fn().mockReturnValue(null);
		mockDeckCreator.build.mockResolvedValue({ validate } as any);
		mockRoom.shouldValidateDeck.mockReturnValue(contentChecked);

		mockEmitter.emit(
			Commands.UPDATE_DECK as unknown as string,
			{ data: Buffer.alloc(10) } as ClientMessage,
			mockRoom,
			mockClient,
		);
		await new Promise(process.nextTick);

		expect(validate).toHaveBeenCalledWith({ contentChecked });
	});

	it("should handle UPDATE_DECK command with validation error", async () => {
		const message = {
			data: Buffer.alloc(10),
		} as ClientMessage;

		const mockError = {
			buffer: jest.fn().mockReturnValue(Buffer.from("error")),
		};
		const mockDeck = {
			validate: jest.fn().mockReturnValue(mockError),
		};
		mockDeckCreator.build.mockResolvedValue(mockDeck as any);

		mockEmitter.emit(Commands.UPDATE_DECK as unknown as string, message, mockRoom, mockClient);
		await new Promise(process.nextTick);

		expect(mockClient.sendMessage).toHaveBeenCalledWith(Buffer.from("error"));
		expect(mockRoom.notReadyUnsafe).toHaveBeenCalledWith(mockClient);
		expect(mockRoom.setDecksToPlayerUnsafe).not.toHaveBeenCalled();
	});

	it("should handle JOIN event (success)", async () => {
		const message = {
			data: Buffer.alloc(50), // JoinGameMessage size
			previousMessage: Buffer.alloc(40), // PlayerInfoMessage size
		} as ClientMessage;

		// Mock PlayerInfo parsing (BufferToUTF16) inside PlayerInfoMessage constructor
		// We might need to mock PlayerInfoMessage or just provide valid buffer.
		// Since we can't easily mock inner constructor, let's rely on it not crashing with empty buffer?
		// Or better, let's mock the methods Room uses.

		mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });
		mockRoom.createPlayerUnsafe = jest.fn().mockReturnValue(mockClient);

		mockEmitter.emit("JOIN", message, mockRoom, mockSocket);
		await new Promise(process.nextTick);

		expect(mockRoom.calculatePlaceUnsafe).toHaveBeenCalled();
		expect(mockRoom.createPlayerUnsafe).toHaveBeenCalled();
		expect(mockRoom.addPlayerUnsafe).toHaveBeenCalledWith(mockClient);
	});

	it("should handle JOIN event (room full -> spectator)", async () => {
		const message = {
			data: Buffer.alloc(50),
			previousMessage: Buffer.alloc(40),
		} as ClientMessage;

		mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue(null); // No place
		mockRoom.createSpectatorUnsafe = jest.fn().mockReturnValue(mockClient);

		mockEmitter.emit("JOIN", message, mockRoom, mockSocket);
		await new Promise(process.nextTick);

		expect(mockRoom.createSpectatorUnsafe).toHaveBeenCalled();
		expect(mockRoom.addSpectatorUnsafe).toHaveBeenCalledWith(mockClient);
	});

	describe("account verification", () => {
		const joinMessage = (): ClientMessage =>
			({
				data: Buffer.alloc(50),
				previousMessage: Buffer.from(
					"4a006100640065006e003a0031003200330034000000000000000000000000000000000000000000",
					"hex",
				),
			}) as ClientMessage;

		it("starts the seated player's verification with the join's PIN", async () => {
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });
			mockRoom.createPlayerUnsafe = jest.fn().mockReturnValue(mockClient);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(accountVerifier.verify).toHaveBeenCalledWith({
				userId: null,
				playerInfo: expect.objectContaining({ name: "Jaden", password: "1234" }),
			});
			await expect(mockClient.setAccountVerification.mock.calls[0][0]).resolves.toBe(true);
		});

		it("keeps a casual player's id null whatever the verification finds", async () => {
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });
			mockRoom.createPlayerUnsafe = jest.fn().mockReturnValue(mockClient);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockRoom.createPlayerUnsafe).toHaveBeenCalledWith(mockSocket, "Jaden", null);
			expect(mockSocket.send).not.toHaveBeenCalledWith(
				ErrorClientMessage.create(ErrorMessages.JOIN_ERROR),
			);
		});

		it("starts the spectator's verification with the account of a bridged socket", async () => {
			Object.assign(mockSocket, { resolvedUserId: "acc-7" });
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue(null);
			mockRoom.createSpectatorUnsafe = jest.fn().mockReturnValue(mockClient);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(accountVerifier.verify).toHaveBeenCalledWith({
				userId: "acc-7",
				playerInfo: expect.objectContaining({ name: "Jaden" }),
			});
			await expect(mockClient.setAccountVerification.mock.calls[0][0]).resolves.toBe(true);
		});

		it("uses the account a ranked join authenticated", async () => {
			Object.assign(mockRoom, { ranked: true });
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue({ id: "user-1" });
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });
			mockRoom.createPlayerUnsafe = jest.fn().mockReturnValue(mockClient);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(accountVerifier.verify).toHaveBeenCalledWith(
				expect.objectContaining({ userId: "user-1" }),
			);
		});
	});

	describe("room authority", () => {
		const kickMessage = (position: number): ClientMessage =>
			({ data: Buffer.from([position]) }) as ClientMessage;

		const seatedGuest = (): jest.Mocked<Client> => {
			const guest = new Client({} as any) as jest.Mocked<Client>;
			Object.assign(guest, {
				...mockClient,
				sendMessage: jest.fn(),
				position: 1,
				isSpectator: false,
				host: false,
				name: "Guest",
			});
			return guest;
		};

		it("ignores KICK from a seated player who is not the host", () => {
			const guest = seatedGuest();
			Object.defineProperty(mockRoom, "players", { value: [guest] });
			Object.assign(mockClient, { host: false, isSpectator: false });

			mockEmitter.emit(Commands.KICK as unknown as string, kickMessage(1), mockRoom, mockClient);

			expect(mockRoom.playerToSpectatorUnsafe).not.toHaveBeenCalled();
			expect(mockRoom.addKick).not.toHaveBeenCalled();
			expect(guest.sendMessage).not.toHaveBeenCalled();
		});

		it("ignores KICK from a spectator", () => {
			const guest = seatedGuest();
			Object.defineProperty(mockRoom, "players", { value: [guest] });
			Object.assign(mockClient, { host: false, isSpectator: true });

			mockEmitter.emit(Commands.KICK as unknown as string, kickMessage(1), mockRoom, mockClient);

			expect(mockRoom.playerToSpectatorUnsafe).not.toHaveBeenCalled();
			expect(mockRoom.addKick).not.toHaveBeenCalled();
		});

		it("does not seat a spectator without an account in a ranked room", () => {
			Object.assign(mockRoom, { ranked: true });
			Object.assign(mockClient, { isSpectator: true, id: null });

			mockEmitter.emit(
				Commands.TO_DUEL as unknown as string,
				{} as ClientMessage,
				mockRoom,
				mockClient,
			);

			expect(mockRoom.spectatorToPlayerUnsafe).not.toHaveBeenCalled();
		});

		it("seats a spectator bound to an account in a ranked room", () => {
			Object.assign(mockRoom, { ranked: true });
			Object.assign(mockClient, { isSpectator: true, id: "user-1" });

			mockEmitter.emit(
				Commands.TO_DUEL as unknown as string,
				{} as ClientMessage,
				mockRoom,
				mockClient,
			);

			expect(mockRoom.spectatorToPlayerUnsafe).toHaveBeenCalledWith(mockClient);
		});

		it("creates the spectator of a full ranked room with the authenticated account", async () => {
			Object.assign(mockRoom, { ranked: true });
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue({ id: "user-1" });
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue(null);
			mockRoom.createSpectatorUnsafe = jest.fn().mockReturnValue(mockClient);
			const message = {
				data: Buffer.alloc(50),
				previousMessage: Buffer.alloc(40),
			} as ClientMessage;

			mockEmitter.emit("JOIN", message, mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockAuthenticatePlayer.run).toHaveBeenCalled();
			expect(mockRoom.createSpectatorUnsafe).toHaveBeenCalledWith(
				mockSocket,
				expect.any(String),
				"user-1",
			);
			expect(mockRoom.addSpectatorUnsafe).toHaveBeenCalledWith(mockClient);
		});

		it("rejects a full ranked room join that fails authentication", async () => {
			Object.assign(mockRoom, { ranked: true });
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue(null);
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue(null);
			mockRoom.createSpectatorUnsafe = jest.fn().mockReturnValue(mockClient);
			const message = {
				data: Buffer.alloc(50),
				previousMessage: Buffer.alloc(40),
			} as ClientMessage;

			mockEmitter.emit("JOIN", message, mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockRoom.createSpectatorUnsafe).not.toHaveBeenCalled();
			expect(mockRoom.addSpectatorUnsafe).not.toHaveBeenCalled();
			expect(mockSocket.send).toHaveBeenCalled();
		});
	});
	describe("rooms created by the server", () => {
		const joinMessage = (): ClientMessage =>
			({ data: Buffer.alloc(50), previousMessage: Buffer.alloc(40) }) as ClientMessage;
		const joinError = ErrorClientMessage.create(ErrorMessages.JOIN_ERROR);

		const joinFullRoom = async (room: { createdByServer: boolean }, bridged: boolean) => {
			Object.assign(mockRoom, room);
			Object.assign(mockSocket, { bridgedFromYgopro: bridged, close: jest.fn() });
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue(null);
			mockRoom.createSpectatorUnsafe = jest.fn().mockReturnValue(mockClient);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);
		};

		it("turns away a joiner from the YGOPro server when no seat is left, instead of making it a spectator", async () => {
			await joinFullRoom({ createdByServer: true }, true);

			expect(mockRoom.createSpectatorUnsafe).not.toHaveBeenCalled();
			expect(mockRoom.addSpectatorUnsafe).not.toHaveBeenCalled();
			expect(mockSocket.send).toHaveBeenLastCalledWith(joinError);
			expect(mockSocket.close).toHaveBeenCalledTimes(1);
		});

		it("still takes an EDOPro client as a spectator when no seat is left", async () => {
			await joinFullRoom({ createdByServer: true }, false);

			expect(mockRoom.addSpectatorUnsafe).toHaveBeenCalledWith(mockClient);
			expect(mockSocket.close).not.toHaveBeenCalled();
		});

		it("still takes a joiner from the YGOPro server as a spectator of a full room hosted by a client", async () => {
			await joinFullRoom({ createdByServer: false }, true);

			expect(mockRoom.addSpectatorUnsafe).toHaveBeenCalledWith(mockClient);
			expect(mockSocket.close).not.toHaveBeenCalled();
		});

		it.each([
			[true, 1],
			[false, 0],
		])("tells its first player the room is casual (created by the server: %p)", async (createdByServer, notices) => {
			const originalRankingEnabled = config.ranking.enabled;
			config.ranking.enabled = true;
			Object.assign(mockRoom, { createdByServer });
			Object.assign(mockClient, { host: true });
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });
			mockRoom.createPlayerUnsafe = jest.fn().mockReturnValue(mockClient);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);
			config.ranking.enabled = originalRankingEnabled;

			const notice = Buffer.from(
				new YGOProStocChat()
					.fromPartial({
						player_type: ChatColor.WHITE,
						msg: "Casual room — results won't affect your rating.",
					})
					.toFullPayload(),
			);
			const sent = mockSocket.send.mock.calls.filter(([frame]) => frame.equals(notice));
			expect(sent).toHaveLength(notices);
		});

		it("does not repeat the notice to the second player", async () => {
			Object.assign(mockRoom, { createdByServer: true });
			Object.assign(mockClient, { host: false });
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 1, team: 1 });
			mockRoom.createPlayerUnsafe = jest.fn().mockReturnValue(mockClient);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockSocket.send).toHaveBeenCalledTimes(1);
		});
	});
	describe("ranked rooms with the verified-account switch", () => {
		const copy =
			"Verify your email to play ranked: log in at evolutionygo.com and confirm it from your profile.";
		const refusal = Buffer.from(
			new YGOProStocChat().fromPartial({ player_type: ChatColor.RED, msg: copy }).toFullPayload(),
		);
		const joinMessage = (): ClientMessage =>
			({ data: Buffer.alloc(50), previousMessage: Buffer.alloc(40) }) as ClientMessage;
		const unverified = UserProfileMother.create({
			id: "user-1",
			emailVerifiedAt: null,
			discordId: null,
			createdAt: new Date("2026-12-05T00:00:00Z"),
		});
		const verifiedProfile = UserProfileMother.create({
			id: "user-2",
			emailVerifiedAt: new Date("2026-12-05T00:00:00Z"),
		});
		const originalRequired = config.verifiedAccount.rankedRequired;

		beforeEach(() => {
			config.verifiedAccount.rankedRequired = true;
			Object.assign(mockRoom, { ranked: true });
			mockRoom.createPlayerUnsafe = jest.fn().mockReturnValue(mockClient);
			mockRoom.createSpectatorUnsafe = jest.fn().mockReturnValue(mockClient);
		});

		afterEach(() => {
			config.verifiedAccount.rankedRequired = originalRequired;
		});

		it("refuses an unverified account a seat with the copy and a join error", async () => {
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue(unverified);
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockSocket.send).toHaveBeenNthCalledWith(1, refusal);
			expect(mockSocket.send).toHaveBeenNthCalledWith(
				2,
				ErrorClientMessage.create(ErrorMessages.JOIN_ERROR),
			);
			expect(mockRoom.addPlayerUnsafe).not.toHaveBeenCalled();
		});

		it("refuses an unverified account the stands of a full ranked room", async () => {
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue(unverified);
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue(null);

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockSocket.send).toHaveBeenCalledWith(refusal);
			expect(mockRoom.addSpectatorUnsafe).not.toHaveBeenCalled();
		});

		it("refuses an unverified account bridged from the YGOPro server", async () => {
			Object.assign(mockSocket, { resolvedUserId: "user-1", bridgedFromYgopro: true });
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue(unverified);
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockSocket.send).toHaveBeenCalledWith(refusal);
			expect(mockRoom.addPlayerUnsafe).not.toHaveBeenCalled();
		});

		it("seats a verified account", async () => {
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue(verifiedProfile);
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockRoom.addPlayerUnsafe).toHaveBeenCalledWith(mockClient);
			expect(mockSocket.send).not.toHaveBeenCalledWith(refusal);
		});

		it("seats an unverified account when the switch is off", async () => {
			config.verifiedAccount.rankedRequired = false;
			mockAuthenticatePlayer.run = jest.fn().mockResolvedValue(unverified);
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockRoom.addPlayerUnsafe).toHaveBeenCalledWith(mockClient);
		});

		it("seats anyone in a casual room", async () => {
			Object.assign(mockRoom, { ranked: false });
			mockAuthenticatePlayer.run = jest.fn();
			mockRoom.calculatePlaceUnsafe = jest.fn().mockReturnValue({ position: 0, team: 0 });

			mockEmitter.emit("JOIN", joinMessage(), mockRoom, mockSocket);
			await new Promise(process.nextTick);

			expect(mockAuthenticatePlayer.run).not.toHaveBeenCalled();
			expect(mockRoom.addPlayerUnsafe).toHaveBeenCalledWith(mockClient);
		});
	});
});
