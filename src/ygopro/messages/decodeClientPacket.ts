import type { Logger } from "@shared/logger/domain/Logger";

interface DecodablePacket<T> {
	fromPayload(data: Uint8Array): T;
}

/**
 * Decodes a packet a client sent. A payload the decoder rejects (too short, or
 * an enum value out of range) is dropped: the caller gets `null` and ignores
 * the packet, and the connection stays open, as srvpro2 does.
 */
export function decodeClientPacket<T>(
	packet: DecodablePacket<T>,
	payload: Uint8Array,
	logger: Logger,
): T | null {
	try {
		return packet.fromPayload(payload);
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		logger.warn(`Protocol decode error: ${reason}`);
		return null;
	}
}
