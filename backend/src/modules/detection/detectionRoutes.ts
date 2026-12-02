import { Router } from "express";
import validationMiddleware from "../../shared/middleware/validationMiddleware";
import type { DetectionController } from "./detectionController";

/**
 * Rotte di detection, montate dall'app sotto /api/detection.
 *   POST /api/detection
 */
export function createDetectionRouter(controller: DetectionController) {
  const router = Router();
  router.post("/", validationMiddleware, controller.detect);
  return router;
}
