import { generateSeed } from "@ygopro/utils/generate-seed";

describe("generateSeed", () => {
	it("returns eight unsigned 32-bit words", () => {
		const seed = generateSeed();

		expect(seed).toHaveLength(8);
		for (const word of seed) {
			expect(Number.isInteger(word)).toBe(true);
			expect(word).toBeGreaterThanOrEqual(0);
			expect(word).toBeLessThanOrEqual(0xffffffff);
		}
	});

	it("draws from the crypto RNG, not Math.random", () => {
		const spy = jest.spyOn(Math, "random");

		const first = generateSeed();
		const second = generateSeed();

		expect(spy).not.toHaveBeenCalled();
		expect(first).not.toEqual(second);
		spy.mockRestore();
	});
});
