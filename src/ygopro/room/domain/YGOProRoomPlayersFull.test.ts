import { Seat } from "@shared/room/admission/domain/Seat";
import { YGOProRoomMother } from "@test-support/mothers/room/YGOProRoomMother";

type Room = ReturnType<typeof YGOProRoomMother.create>;

async function seatGuests(room: Room, seats: Seat[]): Promise<void> {
	for (const [index, seat] of seats.entries()) {
		const name = `player-${index}`;
		const socket = {
			id: `s-${name}`,
			send: jest.fn(),
			close: jest.fn(),
			destroy: jest.fn(),
			onMessage: jest.fn(),
			removeAllListeners: jest.fn(),
		};
		await room
			.admissionTarget(socket as never, { name, password: "" } as never)
			.seatPlayer({ kind: "guest", name }, seat);
	}
}

const TAG_SEATS = [new Seat(0, 0), new Seat(1, 0), new Seat(2, 1), new Seat(3, 1)];

describe("YGOProRoom.isPlayersFull", () => {
	it("is full when both seats of a single room are taken", async () => {
		const room = YGOProRoomMother.create({ command: "s" });
		await seatGuests(room, [new Seat(0, 0), new Seat(1, 1)]);

		expect(room.isPlayersFull).toBe(true);
	});

	it("is not full while a seat of a single room is empty", async () => {
		const room = YGOProRoomMother.create({ command: "s" });
		await seatGuests(room, [new Seat(0, 0)]);

		expect(room.isPlayersFull).toBe(false);
	});

	it("is full when the four seats of a tag room are taken", async () => {
		const room = YGOProRoomMother.create({ command: "t" });
		await seatGuests(room, TAG_SEATS);

		expect(room.isPlayersFull).toBe(true);
	});

	it("is not full while a seat of a tag room is empty", async () => {
		const room = YGOProRoomMother.create({ command: "t" });
		await seatGuests(room, TAG_SEATS.slice(0, 3));

		expect(room.isPlayersFull).toBe(false);
	});
});
