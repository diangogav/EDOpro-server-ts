/** Folder of one match in the bucket: by UTC day, then match id. No player names. */
export function matchFolder(matchId: string, endedAt: Date): string {
	const day = endedAt.toISOString().slice(0, 10).replaceAll("-", "/");

	return `replays/${day}/${matchId}`;
}

export function yrpKey(folder: string, gameNumber: number): string {
	return `${folder}/game-${gameNumber}.yrp`;
}

export function evrpKey(folder: string): string {
	return `${folder}/match.evrp`;
}
