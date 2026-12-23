import { closeContext } from "./closeContext";

describe("closeContext", () => {
	it("adds nothing when the socket recorded no close", () => {
		expect(closeContext(undefined)).toEqual({});
	});

	it("names the code, the reason, who closed and the silence before it", () => {
		expect(closeContext({ code: 1006, reason: "gone", byServer: false, idleMs: 600 })).toEqual({
			closeCode: 1006,
			closeReason: "gone",
			closedBy: "peer",
			idleMs: 600,
		});
	});

	it("leaves out an empty reason and reports a close the server asked for", () => {
		expect(closeContext({ code: 1000, reason: "", byServer: true, idleMs: 0 })).toEqual({
			closeCode: 1000,
			closedBy: "server",
			idleMs: 0,
		});
	});
});
