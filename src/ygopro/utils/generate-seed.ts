import { randomBytes } from "node:crypto";

/**
 * The 256-bit seed of a duel: the deck shuffle and the core's RNG (coins, dice,
 * in-duel shuffles). It ends up in the replay header, so it comes from the OS
 * CSPRNG: past seeds must say nothing about the next ones (Math.random can be
 * reconstructed from a few outputs).
 */
export const generateSeed = (): number[] => {
	const bytes = randomBytes(32);
	const res: number[] = [];
	for (let i = 0; i < 8; i++) {
		res.push(bytes.readUInt32LE(i * 4));
	}
	return res;
};
