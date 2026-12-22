import { createYGOProRoomDeps } from "@ygopro/room/application/createYGOProRoomDeps";
import EventEmitter from "events";

import { PlayerInfoMessage } from "@shared/messages/client-to-server/PlayerInfoMessage";
import { RoomLeague } from "@shared/room/admission/domain/RoomLeague";
import { RANKED_TIME_LIMIT_SECONDS, YGOProRoom } from "@ygopro/room/domain/YGOProRoom";

import { PlayerInfoMessageMother } from "@test-support/mothers/PlayerInfoMessageMother";
import { LoggerMock } from "@test-support/mocks/logger/LoggerMock";
import { MessageRepositoryMock } from "@test-support/mocks/MessageRepositoryMock";

const noPin = PlayerInfoMessageMother.create(); // host name carries no ":pin"
const withPin = { name: "P", password: "1234" } as unknown as PlayerInfoMessage;

const create = (
	command: string,
	playerInfo: PlayerInfoMessage,
	rankedOverride?: boolean,
): YGOProRoom =>
	YGOProRoom.create(
		1,
		command,
		new LoggerMock(),
		new EventEmitter(),
		playerInfo,
		"socket-id",
		new MessageRepositoryMock(),
		createYGOProRoomDeps(),
		rankedOverride,
	);

describe("YGOProRoom league", () => {
	it("a plain room (no PIN, no ticket) is Casual", () => {
		expect(create("ROOM", noPin).league).toBe(RoomLeague.Casual);
	});

	it("a PIN-hosted room is External", () => {
		expect(create("ROOM", withPin).league).toBe(RoomLeague.External);
	});

	it("a ticket-hosted room (rankedOverride) is Verified", () => {
		expect(create("ROOM", noPin, true).league).toBe(RoomLeague.Verified);
	});

	it("the explicit casual flag forces Casual even for a ticket host", () => {
		expect(create("ROOM,casual", noPin, true).league).toBe(RoomLeague.Casual);
	});

	it("derives `ranked` from the league (unchanged behavior)", () => {
		expect(create("ROOM", withPin).ranked).toBe(true);
		expect(create("ROOM", noPin).ranked).toBe(false);
		expect(create("ROOM", noPin, true).ranked).toBe(true);
	});

	it("exposes the league type in toRoomListDTO", () => {
		expect(create("ROOM", withPin).toRoomListDTO().league).toBe("external");
		expect(create("ROOM", noPin, true).toRoomListDTO().league).toBe("verified");
		expect(create("ROOM", noPin).toRoomListDTO().league).toBe("casual");
	});

	it("exposes the league type in toRealTimePresentation", () => {
		expect(create("ROOM", noPin, true).toRealTimePresentation().league).toBe("verified");
	});
});

describe("YGOProRoom ranked turn clock", () => {
	it("gives a ranked room the ranked time limit by default", () => {
		expect(create("ROOM", noPin, true).toRoomListDTO().timeLimit).toBe(RANKED_TIME_LIMIT_SECONDS);
		expect(create("ROOM", withPin).toRoomListDTO().timeLimit).toBe(RANKED_TIME_LIMIT_SECONDS);
	});

	it("keeps the host's explicit time token in a ranked room", () => {
		expect(create("ROOM,tm999", withPin).toRoomListDTO().timeLimit).toBe(999);
		expect(create("ROOM,time5", noPin, true).toRoomListDTO().timeLimit).toBe(300);
	});

	it("keeps the format time limit in a casual room", () => {
		expect(create("ROOM", noPin).toRoomListDTO().timeLimit).toBe(450);
		expect(create("ROOM,casual,tm5", noPin, true).toRoomListDTO().timeLimit).toBe(300);
	});
});
