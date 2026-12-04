import { ConfirmedCardsMemory } from "./ConfirmedCardsMemory";

const gameMessage = (type: number, body: number[] = []): Buffer => {
	const payload = Buffer.from([0x01, type, ...body]);
	const length = Buffer.alloc(2);
	length.writeUInt16LE(payload.length, 0);

	return Buffer.concat([length, payload]);
};

const confirmation = (code: number): Buffer => gameMessage(31, [0, 0, 1, code & 0xff]);

describe("ConfirmedCardsMemory", () => {
	const chooser = { name: "chooser" };
	const rival = { name: "rival" };

	it("gives back the confirmations a player was sent, in arrival order", () => {
		const memory = new ConfirmedCardsMemory();
		const hand = confirmation(1);
		const deck = confirmation(2);
		memory.note(chooser, hand);
		memory.note(chooser, deck);

		expect(memory.framesFor(chooser)).toEqual([hand, deck]);
	});

	it("ignores every other game message", () => {
		const memory = new ConfirmedCardsMemory();
		memory.note(chooser, gameMessage(15, [0, 0]));
		memory.note(chooser, gameMessage(2, [3, 0]));

		expect(memory.framesFor(chooser)).toEqual([]);
	});

	it("keeps each player's confirmations apart", () => {
		const memory = new ConfirmedCardsMemory();
		const hand = confirmation(1);
		memory.note(chooser, hand);

		expect(memory.framesFor(rival)).toEqual([]);
	});

	it("forgets a player's confirmations once that player responds", () => {
		const memory = new ConfirmedCardsMemory();
		memory.note(chooser, confirmation(1));
		memory.note(rival, confirmation(2));
		memory.answered(chooser);

		expect(memory.framesFor(chooser)).toEqual([]);
		expect(memory.framesFor(rival)).toHaveLength(1);
	});
});
