import { SocketCloseInfo } from "@shared/socket/domain/ISocket";

/**
 * The fields the disconnect log line carries about how a connection ended:
 * the WebSocket close code and reason, who asked for the close and how long
 * the peer had been silent. A TCP socket, or a close the socket did not
 * record, adds nothing.
 */
export function closeContext(info: SocketCloseInfo | undefined): Record<string, unknown> {
	if (!info) {
		return {};
	}

	return {
		closeCode: info.code,
		...(info.reason ? { closeReason: info.reason } : {}),
		closedBy: info.byServer ? "server" : "peer",
		idleMs: info.idleMs,
	};
}
