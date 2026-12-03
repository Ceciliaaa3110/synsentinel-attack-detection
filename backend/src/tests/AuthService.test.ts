import jwt from "jsonwebtoken";
import { AuthService } from "../modules/auth/AuthService";
import { createTestKeys, fakeHasher } from "./fakes";

describe("AuthService (JWT RS256)", () => {
  const keys = createTestKeys();
  const otherKeys = createTestKeys();
  let service: AuthService;

  beforeAll(() => {
    const userRepository = {
      findByUsername: jest.fn(async (username: string) =>
        username === "mario" ? { id: 1, username: "mario", password: "hashed:password1", role: "SENSOR" } : null
      ),
    };
    service = new AuthService(userRepository as any, fakeHasher, keys.privateKey, "1h");
  });

  test("credenziali corrette: JWT firmato RS256 con id, username e ruolo", async () => {
    const token = await service.login("mario", "password1");

    expect(jwt.decode(token, { complete: true })?.header.alg).toBe("RS256");
    expect(jwt.verify(token, keys.publicKey, { algorithms: ["RS256"] })).toMatchObject({ id: 1, username: "mario", role: "SENSOR" });
  });

  test("il token non è verificabile con una chiave pubblica diversa", async () => {
    const token = await service.login("mario", "password1");

    expect(() => jwt.verify(token, otherKeys.publicKey, { algorithms: ["RS256"] })).toThrow();
  });

  test("password errata: errore 401", async () => {
    await expect(service.login("mario", "sbagliata1")).rejects.toMatchObject({ statusCode: 401 });
  });

  test("utente inesistente: errore 401 con lo stesso messaggio", async () => {
    await expect(service.login("nessuno", "password1")).rejects.toThrow("Credenziali non valide");
  });

  test("campi mancanti: errore 400", async () => {
    await expect(service.login(undefined, "password1")).rejects.toMatchObject({ statusCode: 400 });
  });
});
