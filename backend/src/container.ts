import type { AppConfig } from "./config/env";
import createAuthMiddleware from "./shared/middleware/authMiddleware";

import { UserRepository } from "./modules/auth/UserRepository";
import { AuthService } from "./modules/auth/AuthService";
import { AuthController } from "./modules/auth/authController";

import { RuleBasedClassifier } from "./modules/detection/classifiers/RuleBasedClassifier";
import { DecisionPolicy } from "./modules/detection/policy/DecisionPolicy";
import { IpStateStore } from "./modules/detection/store/IpStateStore";
import { TrafficAnalysisRepository } from "./modules/detection/TrafficAnalysisRepository";
import { BlockedIpRepository } from "./modules/detection/BlockedIpRepository";
import { DetectionService } from "./modules/detection/DetectionService";
import { MonitoringService } from "./modules/detection/MonitoringService";
import { DetectionController } from "./modules/detection/detectionController";

import { AdminController } from "./modules/admin/adminController";

/**
 * Composition root: l'unico punto dell'applicazione in cui gli oggetti vengono creati
 * e collegati tra loro (dependency injection manuale).
 * Le altre classi ricevono le dipendenze nel costruttore e non sanno quale implementazione stanno usando:
 * per cambiare algoritmo di classificazione basta modificare la riga del classifier qui sotto.
 */
export function createContainer(config: AppConfig) {
  // condivisi
  const authMiddleware = createAuthMiddleware(config.jwtSecret);

  // modulo auth
  const userRepository = new UserRepository();
  const authService = new AuthService(userRepository, config.jwtSecret, config.jwtExpiresIn);

  // modulo detection
  const ipStateStore = new IpStateStore(); // un'unica istanza condivisa da detection e monitoraggio
  const analysisRepository = new TrafficAnalysisRepository();
  const d = config.detection;
  const detectionService = new DetectionService(
    new RuleBasedClassifier({ // <- strategia di classificazione in uso
      synFloodMinSyn: d.synFloodMinSyn,
      synFloodMinRatio: d.synFloodMinRatio,
      volumetricMinPackets: d.volumetricMinPackets,
      bruteForceMinConnections: d.bruteForceMinConnections,
    }),
    new DecisionPolicy(d.bruteForceBlockAfter),
    ipStateStore,
    analysisRepository,
    new BlockedIpRepository(),
    { blockMinutes: d.blockMinutes, bruteForceWindowMinutes: d.bruteForceWindowMinutes }
  );
  const monitoringService = new MonitoringService(ipStateStore, analysisRepository);

  return {
    authMiddleware,
    authController: new AuthController(authService),
    detectionController: new DetectionController(detectionService),
    adminController: new AdminController(monitoringService),
  };
}

export type Container = ReturnType<typeof createContainer>;
