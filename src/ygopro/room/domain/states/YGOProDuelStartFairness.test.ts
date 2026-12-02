import EventEmitter from "events";
import {
	HandResult,
	TurnPlayerResult,
	YGOProCtosHandResult,
	YGOProCtosTpResult,
} from "ygopro-msg-encode";
import { Commands } from "@shared/messages/Commands";
import type { ClientMessage } from "@shared/messages/MessageProcessor";
import type { Logger } from "@shared/logger/domain/Logger";
import { LoggerMock } from "@test-support/mocks/logger/LoggerMock";
import { YGOProRockPaperScissorState } from "@ygopro/room/domain/states/YGOProRockPaperScissorState";
import { YGOProChoosingOrderState } from "@ygopro/room/domain/states/YGOProChoosingOrderState";

function logger(): Logger {
	return new LoggerMock();
}

const abandonment = { abandonBetweenDuels: jest.fn() } as never;

function player(team: number, position: number) {
	return {
		team,
		position,
		isCaptain: true,
		logger: logger(),
		sendMessageToClient: jest.fn(),
	};
}

function roomWith(players: ReturnType<typeof player>[]) {
	return {
		players,
		spectators: [],
		getTeamPlayers: (team: number) => players.filter((p) => p.team === team),
		messageSender: {
			handResultMessage: jest.fn(),
			selectTpMessage: jest.fn(),
			changeSideMessage: jest.fn(),
		},
		setClientWhoChoosesTurn: jest.fn(),
		choosingOrder: jest.fn(),
		clientWhoChoosesTurn: undefined as unknown,
		setPositionSwapped: jest.fn(),
		dueling: jest.fn(),
	};
}

function message(data: Buffer): ClientMessage {
	return { data, raw: data } as unknown as ClientMessage;
}

describe("YGOProRockPaperScissorState hand validation", () => {
	it("ignores a hand outside rock, scissors and paper, so it cannot win the RPS", () => {
		const emitter = new EventEmitter();
		new YGOProRockPaperScissorState(emitter, logger(), abandonment);
		const team0 = player(0, 0);
		const team1 = player(1, 1);
		const room = roomWith([team0, team1]);

		const invalid = Buffer.from([5]);
		const paper = Buffer.from(
			new YGOProCtosHandResult().fromPartial({ res: HandResult.PAPER }).toPayload(),
		);
		emitter.emit(Commands.RPS_CHOICE as unknown as string, message(invalid), room, team0);
		emitter.emit(Commands.RPS_CHOICE as unknown as string, message(paper), room, team1);

		expect(room.setClientWhoChoosesTurn).not.toHaveBeenCalled();
		expect(room.choosingOrder).not.toHaveBeenCalled();
	});
});

describe("YGOProChoosingOrderState turn choice", () => {
	function setup() {
		const emitter = new EventEmitter();
		new YGOProChoosingOrderState(emitter, logger(), abandonment);
		const winner = player(0, 0);
		const loser = player(1, 1);
		const room = roomWith([winner, loser]);
		room.clientWhoChoosesTurn = winner;
		const first = Buffer.from(
			new YGOProCtosTpResult().fromPartial({ res: TurnPlayerResult.FIRST }).toPayload(),
		);
		return { emitter, room, winner, loser, first };
	}

	it("ignores a turn choice from a player who does not choose", () => {
		const { emitter, room, loser, first } = setup();

		emitter.emit(Commands.TURN_CHOICE as unknown as string, message(first), room, loser);

		expect(room.dueling).not.toHaveBeenCalled();
	});

	it("ignores a turn choice outside first and second, so the chooser can send it again", () => {
		const { emitter, room, winner, first } = setup();

		emitter.emit(
			Commands.TURN_CHOICE as unknown as string,
			message(Buffer.from([7])),
			room,
			winner,
		);

		expect(room.setPositionSwapped).not.toHaveBeenCalled();
		expect(room.dueling).not.toHaveBeenCalled();

		emitter.emit(Commands.TURN_CHOICE as unknown as string, message(first), room, winner);

		expect(room.dueling).toHaveBeenCalled();
	});

	it("starts the duel with the chooser's decision, matched by seat", () => {
		const { emitter, room, winner, first } = setup();
		const reconnected = { ...winner, logger: logger() };

		emitter.emit(Commands.TURN_CHOICE as unknown as string, message(first), room, reconnected);

		expect(room.setPositionSwapped).toHaveBeenCalledWith(false);
		expect(room.dueling).toHaveBeenCalled();
	});
});
