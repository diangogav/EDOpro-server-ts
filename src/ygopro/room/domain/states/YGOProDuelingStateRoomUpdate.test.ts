/**
 * Exercises the real YGOProDuelingState.broadcastRoomUpdate(), the live
 * UPDATE-ROOM sent on every turn and LP change. It only reads this.room and the
 * shared room-list port, so it runs on a prototype instance without the
 * OCGCore spin-up the full constructor needs.
 */
import WebSocketSingleton from "src/web-socket-server/WebSocketSingleton";

import { YGOProDuelingState } from "./YGOProDuelingState";

jest.mock("src/web-socket-server/WebSocketSingleton");

type TestableDuelingState = { broadcastRoomUpdate(): void };

function buildState(room: object): TestableDuelingState {
	const state = Object.create(YGOProDuelingState.prototype);
	Object.assign(state, { room });
	return state as TestableDuelingState;
}

describe("YGOProDuelingState.broadcastRoomUpdate()", () => {
	let broadcast: jest.Mock;

	beforeEach(() => {
		broadcast = jest.fn();
		(WebSocketSingleton.getInstance as jest.Mock).mockReturnValue({ broadcast });
	});

	it.each([
		["a listed room", true],
		["an unlisted reserved room", false],
	])("sends UPDATE-ROOM for %s", (_label, isListed) => {
		const presentation = { id: 7 };
		const room = { isListed, toRealTimePresentation: () => presentation };

		buildState(room).broadcastRoomUpdate();

		expect(broadcast).toHaveBeenCalledWith({ action: "UPDATE-ROOM", data: presentation });
	});
});
