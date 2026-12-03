import { RequestHandler, Router } from "express";
import validationMiddleware from "../../shared/middleware/validationMiddleware";
import roleMiddleware from "../../shared/middleware/roleMiddleware";
import { Role } from "../auth/Role";
import type { DetectionController } from "./detectionController";

/**
 * Rotte di detection, montate dall'app sotto /api/detection.
 * Solo i client autenticati (ruolo SENSOR, ad esempio un sensore di rete o il simulatore) o un amministratore possono inviare traffico.
 *   POST /api/detection
 */
export function createDetectionRouter(controller: DetectionController, authMiddleware: RequestHandler) {
  const router = Router();
  router.post("/", authMiddleware, roleMiddleware(Role.SENSOR, Role.ADMIN), validationMiddleware, controller.detect);
  return router;
}
