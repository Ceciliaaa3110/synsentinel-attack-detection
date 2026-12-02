import { Router } from "express";
import type { AuthController } from "./authController";

/**
 * Rotte di autenticazione, montate dall'app sotto /api/auth.
 *   POST /api/auth/login
 */
export function createAuthRouter(controller: AuthController) {
  const router = Router();
  router.post("/login", controller.login);
  return router;
}
