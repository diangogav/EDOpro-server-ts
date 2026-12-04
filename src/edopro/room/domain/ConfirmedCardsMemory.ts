const COMMAND_OFFSET = 2;
const MESSAGE_OFFSET = 3;
const STOC_GAME_MSG = 0x01;
const MSG_CONFIRM_CARDS = 31;

/**
 * The card confirmations each player was sent since their last response, so a
 * player who comes back mid-prompt sees the cards that prompt is about.
 *
 * A selection strips the codes of every card the rival controls, so an effect
 * that shows the rival's hand and then asks for one of its cards (Trap
 * Dustshoot) relies on the earlier confirmation alone. A returning player is
 * sent the pending prompt again but not that confirmation, and would pick
 * among face-down cards.
 *
 * A response ends the prompt the confirmations belonged to, so it forgets them.
 */
export class ConfirmedCardsMemory<Recipient extends object> {
	private readonly confirmations = new Map<Recipient, Buffer[]>();

	/** Records `frame` when it is a card confirmation sent to `recipient`. */
	public note(recipient: Recipient, frame: Buffer): void {
		if (!ConfirmedCardsMemory.isConfirmation(frame)) {
			return;
		}
		const frames = this.confirmations.get(recipient) ?? [];
		frames.push(frame);
		this.confirmations.set(recipient, frames);
	}

	/** `recipient` answered a prompt: what it was shown before belongs to the past. */
	public answered(recipient: Recipient): void {
		this.confirmations.delete(recipient);
	}

	/** The confirmations to send `recipient` again, in the order they arrived. */
	public framesFor(recipient: Recipient): Buffer[] {
		return [...(this.confirmations.get(recipient) ?? [])];
	}

	private static isConfirmation(frame: Buffer): boolean {
		return (
			frame.length > MESSAGE_OFFSET &&
			frame[COMMAND_OFFSET] === STOC_GAME_MSG &&
			frame[MESSAGE_OFFSET] === MSG_CONFIRM_CARDS
		);
	}
}
