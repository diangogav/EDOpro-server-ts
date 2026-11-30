import { ClientMother } from "@test-support/mothers/client/ClientMother";
import { RoomMother } from "@test-support/mothers/room/RoomMother";

const RELAY = 0x80;

describe("Room.duelistsSeated", () => {
	it("is false while a seat of a single duel is empty", () => {
		const room = RoomMother.create({ team0: 1, team1: 1, duelFlagsLow: 0 });
		room.addPlayerUnsafe(ClientMother.create({ team: 0, position: 0 }));

		expect(room.duelistsSeated).toBe(false);
	});

	it("is true once every seat is taken", () => {
		const room = RoomMother.create({ team0: 1, team1: 1, duelFlagsLow: 0 });
		room.addPlayerUnsafe(ClientMother.create({ team: 0, position: 0 }));
		room.addPlayerUnsafe(ClientMother.create({ team: 1, position: 1 }));

		expect(room.duelistsSeated).toBe(true);
	});

	it("asks a relay duel only for one duelist on each team", () => {
		const room = RoomMother.create({ team0: 3, team1: 3, duelFlagsLow: RELAY });
		room.addPlayerUnsafe(ClientMother.create({ team: 0, position: 0 }));

		expect(room.duelistsSeated).toBe(false);

		room.addPlayerUnsafe(ClientMother.create({ team: 1, position: 3 }));

		expect(room.duelistsSeated).toBe(true);
	});
});
