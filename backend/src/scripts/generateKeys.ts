import { generateKeyPairSync } from "crypto";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { dirname } from "path";

/**
 * Genera la coppia di chiavi RSA usata per i token JWT (algoritmo RS256):
 * - keys/private.pem: firma i token, deve restare solo sul server
 * - keys/public.pem: verifica i token
 * Per sicurezza non sovrascrive chiavi esistenti, salvo con l'opzione --force
 * (che invalida tutti i token già emessi).
 *
 * Uso: npm run keys   oppure   npm run keys -- --force
 */
const privatePath = process.env.JWT_PRIVATE_KEY_PATH ?? "keys/private.pem";
const publicPath = process.env.JWT_PUBLIC_KEY_PATH ?? "keys/public.pem";
const force = process.argv.includes("--force");

if (!force && (existsSync(privatePath) || existsSync(publicPath))) {
  console.log(`Le chiavi esistono già (${privatePath}, ${publicPath}). Usare --force per rigenerarle.`);
  process.exit(0);
}

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

for (const path of [privatePath, publicPath]) mkdirSync(dirname(path), { recursive: true });
writeFileSync(privatePath, privateKey, { mode: 0o600 }); // leggibile solo dal proprietario
writeFileSync(publicPath, publicKey);

console.log(`Chiavi generate: ${privatePath} (privata), ${publicPath} (pubblica)`);
