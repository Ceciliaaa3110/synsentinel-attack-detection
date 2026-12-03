import { RequestHandler, Router } from "express";
import roleMiddleware from "../../shared/middleware/roleMiddleware";
import { Role } from "../auth/Role";
import type { AdminController } from "./adminController";

/**
 * Rotte amministrative, montate dall'app sotto /api/admin.
 * Il controllo di token e ruolo è applicato una volta sola a tutto il router.
 *   GET    /api/admin/statistics   stato in memoria degli IP
 *   GET    /api/admin/analysis     storico delle analisi
 *   GET    /api/admin/blocked      storico dei blocchi
 *   DELETE /api/admin/cache        svuota lo stato in memoria degli IP
 *   POST   /api/admin/users        crea un utente SENSOR
 *   GET    /api/admin/users        elenco degli utenti (senza password)
 */
export function createAdminRouter(controller: AdminController, authMiddleware: RequestHandler) {
  const router = Router();
  router.use(authMiddleware, roleMiddleware(Role.ADMIN));

  router.get("/statistics", controller.getStatistics);
  router.get("/analysis", controller.getTrafficAnalysis);
  router.get("/blocked", controller.getBlockedIps);
  router.delete("/cache", controller.clearCache);
  router.post("/users", controller.createUser);
  router.get("/users", controller.listUsers);

  return router;
}
