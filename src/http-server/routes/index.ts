import { Express } from "express";

import { TicketRepository } from "../../shared/ticket/domain/TicketRepository";
import { Logger } from "../../shared/logger/domain/Logger";
import { UserAuth } from "../../shared/user-auth/application/UserAuth";
import { VerifyAccount } from "../../shared/user-profile/application/VerifyAccount";
import { UserProfilePostgresRepository } from "../../shared/user-profile/infrastructure/postgres/UserProfilePostgresRepository";
import { config } from "../../config";
import { UserProfileBanChecker } from "../../ygopro/matchmaking/infrastructure/UserProfileBanChecker";
import { UserProfileDisplayNameResolver } from "../../ygopro/matchmaking/infrastructure/UserProfileDisplayNameResolver";
import { findSeatOfUser } from "../../shared/room/domain/reconnect/findSeatOfUser";
import RoomList from "../../edopro/room/infrastructure/RoomList";
import YGOProRoomList from "../../ygopro/room/infrastructure/YGOProRoomList";
import { ActiveDuelController } from "../controllers/ActiveDuelController";
import { CancelMatchmakingController } from "../controllers/CancelMatchmakingController";
import { ClientDiagnosticsController } from "../controllers/ClientDiagnosticsController";
import { ClientFunnelController } from "../controllers/ClientFunnelController";
import { EnqueueMatchmakingController } from "../controllers/EnqueueMatchmakingController";
import { MatchmakingDepthController } from "../controllers/MatchmakingDepthController";
import { MatchmakingStatusController } from "../controllers/MatchmakingStatusController";
import { GetBanListDetailController } from "../controllers/GetBanListDetailController";
import { GetBanListsController } from "../controllers/GetBanListsController";
import { GetDatabaseCardsController } from "../controllers/GetDatabaseCardsController";
import { GetDatabasesController } from "../controllers/GetDatabasesController";
import { GetResourceVersionController } from "../controllers/GetResourceVersionController";
import { GetRoomListController } from "../controllers/GetRoomListController";
import { InspectPageController } from "../controllers/InspectPageController";
import { RoomListController } from "../controllers/RoomListController";
import { SearchCardsController } from "../controllers/SearchCardsController";
import { ServerMessagesController } from "../controllers/ServerMessagesController";
import { AuthAdminMiddleware } from "../middlewares/AuthAdminMiddleware";
import {
	ActiveDuelRateLimitMiddleware,
	ClientDiagnosticsRateLimitMiddleware,
	ClientFunnelRateLimitMiddleware,
	EnqueueRateLimitMiddleware,
	QueueDepthRateLimitMiddleware,
	RateLimitMiddleware,
} from "../middlewares/RateLimitMiddleware";

export function loadRoutes(app: Express, logger: Logger, tickets: TicketRepository): void {
	app.get("/", (req, res) => new InspectPageController().run(req, res));

	app.get("/api/getrooms", (req, res) => new GetRoomListController().run(req, res));

	const profiles = new UserProfilePostgresRepository();
	const matchmakingDisplayNames = new UserProfileDisplayNameResolver(profiles);
	const matchmakingBans = new UserProfileBanChecker(profiles);
	const matchmakingAccountVerifier = new VerifyAccount(
		new UserAuth(profiles),
		config.verifiedAccount.cutoff,
		logger,
	);

	app.post("/api/matchmaking/queue", EnqueueRateLimitMiddleware, (req, res) =>
		new EnqueueMatchmakingController(
			logger,
			tickets,
			matchmakingDisplayNames,
			matchmakingBans,
			matchmakingAccountVerifier,
			config.verifiedAccount.rankedRequired,
		).run(req, res),
	);

	// Verified seats in EDOPro rooms only come from the YGOPro server's bridge, so
	// every seat found here is one the WebSocket RESUME_SEAT can take over.
	app.post("/api/me/active-duel", ActiveDuelRateLimitMiddleware, (req, res) =>
		new ActiveDuelController(
			tickets,
			(userId) =>
				findSeatOfUser([...YGOProRoomList.getRooms(), ...RoomList.getRooms()], userId) !== null,
		).run(req, res),
	);

	app.post("/api/client-diagnostics", ClientDiagnosticsRateLimitMiddleware, (req, res) =>
		new ClientDiagnosticsController(logger).run(req, res),
	);

	app.post("/api/client-funnel", ClientFunnelRateLimitMiddleware, (req, res) =>
		new ClientFunnelController(logger).run(req, res),
	);

	app.get("/api/matchmaking/depth", QueueDepthRateLimitMiddleware, (req, res) =>
		new MatchmakingDepthController().run(req, res),
	);

	app.get("/api/matchmaking/status", RateLimitMiddleware, (req, res) =>
		new MatchmakingStatusController().run(req, res),
	);

	app.delete("/api/matchmaking/queue", RateLimitMiddleware, (req, res) =>
		new CancelMatchmakingController().run(req, res),
	);

	app.get("/api/rooms", (req, res) => new RoomListController().run(req, res));

	app.get("/api/banlists", RateLimitMiddleware, (req, res) =>
		new GetBanListsController().run(req, res),
	);

	app.get("/api/banlists/:engine/:name", RateLimitMiddleware, async (req, res) => {
		await new GetBanListDetailController().run(req, res);
	});

	app.get("/api/databases", RateLimitMiddleware, async (req, res) => {
		await new GetDatabasesController().run(req, res);
	});

	app.get("/api/resources/version", RateLimitMiddleware, (req, res) =>
		new GetResourceVersionController().run(req, res),
	);

	app.get("/api/databases/cards", RateLimitMiddleware, async (req, res) => {
		await new GetDatabaseCardsController().run(req, res);
	});

	app.get("/api/cards", RateLimitMiddleware, async (req, res) => {
		await new SearchCardsController().run(req, res);
	});

	app.use("/api/admin", AuthAdminMiddleware);

	app.post("/api/admin/message", async (req, res) => {
		await new ServerMessagesController().run(req, res);
	});
}
