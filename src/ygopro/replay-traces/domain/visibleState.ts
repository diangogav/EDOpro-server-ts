import { Table, TableCard, TableSide } from "./ReplayGame";

const POS_FACEUP = 0x5;

export interface ZoneCardView {
	id: number;
	position: number;
	sequence: number;
}

export interface SideView {
	hand: number[];
	handCount: number;
	monsters: Array<ZoneCardView | null>;
	spells: Array<ZoneCardView | null>;
	graveyard: number[];
	banished: number[];
	deckCount: number;
	extraCount: number;
}

/** The `state` of a WindBot decision log line: `bot` is the seat that decides. */
export interface VisibleState {
	bot: SideView;
	opponent: SideView;
	chain: Array<{ id: number; controller: number }>;
}

const isFaceUp = (card: TableCard) => (card.position & POS_FACEUP) !== 0;

function sideView(side: TableSide, own: boolean): SideView {
	// The seat knows its own cards; of the opponent's it sees only the face-up ones.
	const code = (card: TableCard) => (own || isFaceUp(card) ? card.code : 0);
	const zone = (cards: Array<TableCard | null>) =>
		cards.map((card) =>
			card === null ? null : { id: code(card), position: card.position, sequence: card.sequence },
		);

	return {
		hand: side.hand.map(code),
		handCount: side.hand.length,
		monsters: zone(side.monsters),
		spells: zone(side.spells),
		graveyard: side.graveyard.map((card) => card.code),
		banished: side.banished.map(code),
		deckCount: side.deckCount,
		extraCount: side.extraCount,
	};
}

/** What one duel player could see of the table, in WindBot's log shape. */
export function visibleState(table: Table, seat: number): VisibleState {
	return {
		bot: sideView(table.players[seat], true),
		opponent: sideView(table.players[1 - seat], false),
		// WindBot numbers controllers from its own seat: 0 is the deciding player.
		chain: table.chain.map((link) => ({
			id: link.code,
			controller: link.controller === seat ? 0 : 1,
		})),
	};
}
