import { generateKeyPairSync } from "crypto";
import { PasswordHasher } from "../modules/auth/PasswordHasher";

/**
 * Oggetti di prova condivisi dai test dell'autenticazione.
 */

// hasher finto: evita bcrypt (lento) nei test, mantenendo il comportamento "hash diverso dalla password"
export const fakeHasher: PasswordHasher = {
  hash: async (password: string) => `hashed:${password}`,
  compare: async (password: string, hash: string) => hash === `hashed:${password}`,
};

// coppia di chiavi RSA generata al volo, come quella prodotta da "npm run keys"
export function createTestKeys() {
  return generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
}
