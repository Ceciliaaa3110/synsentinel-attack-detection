import express from "express";
import type { Container } from "./container";
import { createAuthRouter } from "./modules/auth/authRoutes";
import { createDetectionRouter } from "./modules/detection/detectionRoutes";
import { createAdminRouter } from "./modules/admin/adminRoutes";
import notFoundMiddleware from "./shared/middleware/notFoundMiddleware";
import errorMiddleware from "./shared/middleware/errorMiddleware";

/**
 * Crea l'applicazione Express a partire dal container delle dipendenze.
 * Ogni modulo ha il proprio prefisso, quindi i percorsi completi restano:
 *   POST   /api/auth/login
 *   POST   /api/detection
 *   GET    /api/admin/statistics | analysis | blocked | users
 *   POST   /api/admin/users
 *   DELETE /api/admin/cache
 */
export function createApp(container: Container) {
  const app = express();

  app.use(express.json());

  app.use("/api/auth", createAuthRouter(container.authController));
  app.use("/api/detection", createDetectionRouter(container.detectionController, container.authMiddleware));
  app.use("/api/admin", createAdminRouter(container.adminController, container.authMiddleware));

  app.use(notFoundMiddleware); // rotte inesistenti -> 404 JSON
  app.use(errorMiddleware);    // deve essere registrato per ultimo

  return app;
}
