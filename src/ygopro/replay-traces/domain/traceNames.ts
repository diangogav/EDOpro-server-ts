/**
 * Names WindBot gives to the prompts it logs (`GameMessage` in
 * YGOSharp.OCGWrapper.Enums), keyed by message identifier.
 */
const PROMPT_NAMES = new Map<number, string>([
	[10, "SelectBattleCmd"],
	[11, "SelectIdleCmd"],
	[12, "SelectEffectYn"],
	[13, "SelectYesNo"],
	[14, "SelectOption"],
	[15, "SelectCard"],
	[16, "SelectChain"],
	[18, "SelectPlace"],
	[19, "SelectPosition"],
	[20, "SelectTribute"],
	[21, "SortChain"],
	[22, "SelectCounter"],
	[23, "SelectSum"],
	[24, "SelectDisfield"],
	[25, "SortCard"],
	[26, "SelectUnselect"],
	[132, "RockPaperScissors"],
	[140, "AnnounceRace"],
	[141, "AnnounceAttrib"],
	[142, "AnnounceCard"],
	[143, "AnnounceNumber"],
]);

/** WindBot's `DuelPhase` names, keyed by phase bit. */
const PHASE_NAMES = new Map<number, string>([
	[0x01, "Draw"],
	[0x02, "Standby"],
	[0x04, "Main1"],
	[0x08, "BattleStart"],
	[0x10, "BattleStep"],
	[0x20, "Damage"],
	[0x40, "DamageCal"],
	[0x80, "Battle"],
	[0x100, "Main2"],
	[0x200, "End"],
]);

export function promptName(identifier: number): string {
	return PROMPT_NAMES.get(identifier) ?? String(identifier);
}

/** Before the first phase starts WindBot prints its default phase, `0`. */
export function phaseName(phase: number): string {
	return PHASE_NAMES.get(phase) ?? String(phase);
}
