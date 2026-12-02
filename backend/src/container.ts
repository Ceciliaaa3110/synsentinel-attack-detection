import type { AppConfig } from "./config/env";
import createAuthMiddleware from "./shared/middleware/authMiddleware";

import { UserRepository } from "./modules/auth/UserRepository";
import { BcryptPasswordHasher } from "./modules/auth/PasswordHasher";
import { UserService } from "./modules/auth/UserService";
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
  const authMiddleware = createAuthMiddleware(config.jwtPublicKey); // verifica con la chiave pubblica

  // modulo auth
  const userRepository = new UserRepository();
  const hasher = new BcryptPasswordHasher();
  const authService = new AuthService(userRepository, hasher, config.jwtPrivateKey, config.jwtExpiresIn); // firma con la chiave privata
  const userService = new UserService(userRepository, hasher);

  // modulo detection
  const ipStateStore = new IpStateStore(); // un'unica istanza condivisa da detection e monitoraggio
  const analysisRepository = new TrafficAnalysisRepository();
  const blockedIpRepository = new BlockedIpRepository();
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
    blockedIpRepository,
    { blockMinutes: d.blockMinutes, bruteForceWindowMinutes: d.bruteForceWindowMinutes }
  );
  const monitoringService = new MonitoringService(ipStateStore, analysisRepository, blockedIpRepository);

  return {
    authMiddleware,
    authController: new AuthController(authService),
    detectionController: new DetectionController(detectionService),
    adminController: new AdminController(monitoringService, userService),
  };
}

export type Container = ReturnType<typeof createContainer>;
