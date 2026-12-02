import { RequestHandler, Router } from "express";
import roleMiddleware from "../../shared/middleware/roleMiddleware";
import { Role } from "../auth/Role";
import type { AdminController } from "./adminController";

/**
 * Rotte amministrative, montate dall'app sotto /api/admin.
 * Il controllo di token e ruolo è applicato una volta sola a tutto il router.
 *   DELETE /api/admin/cache
 *   GET    /api/admin/statistics
 *   GET    /api/admin/analysis
 */
export function createAdminRouter(controller: AdminController, authMiddleware: RequestHandler) {
  const router = Router();
  router.use(authMiddleware, roleMiddleware(Role.ADMIN));

  router.delete("/cache", controller.clearCache);
  router.get("/statistics", controller.getStatistics);
  router.get("/analysis", controller.getTrafficAnalysis);

  return router;
}
