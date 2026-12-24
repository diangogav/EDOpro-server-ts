import { acceptsFormat } from "./acceptsFormat";

describe("acceptsFormat", () => {
	it("keeps every format when the list is empty", () => {
		expect(acceptsFormat([], "TCG")).toBe(true);
	});

	it("matches a listed ban list name ignoring case", () => {
		expect(acceptsFormat(["Goat"], "GOAT")).toBe(true);
	});

	it("drops a ban list that is not listed", () => {
		expect(acceptsFormat(["Goat"], "Edison")).toBe(false);
	});
});
