import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { AuthService } from "../modules/auth/AuthService";
import { AppError } from "../shared/errors/AppError";

describe("AuthService", () => {
  const secret = "chiave-di-test";
  let userRepository: { findByUsername: jest.Mock };
  let service: AuthService;

  beforeAll(async () => {
    const hash = await bcrypt.hash("password-giusta", 4);
    userRepository = {
      findByUsername: jest.fn(async (username: string) =>
        username === "mario" ? { id: 1, username: "mario", password: hash, role: "USER" } : null
      ),
    };
    service = new AuthService(userRepository as any, secret, "1h");
  });

  test("credenziali corrette: restituisce un JWT con id, username e ruolo", async () => {
    const token = await service.login("mario", "password-giusta");
    const payload: any = jwt.verify(token, secret);

    expect(payload).toMatchObject({ id: 1, username: "mario", role: "USER" });
  });

  test("password errata: errore 401", async () => {
    await expect(service.login("mario", "sbagliata")).rejects.toMatchObject({ statusCode: 401 });
  });

  test("utente inesistente: errore 401 con lo stesso messaggio", async () => {
    await expect(service.login("nessuno", "x")).rejects.toThrow("Credenziali non valide");
  });

  test("campi mancanti: errore 400", async () => {
    await expect(service.login(undefined, "x")).rejects.toBeInstanceOf(AppError);
    await expect(service.login(undefined, "x")).rejects.toMatchObject({ statusCode: 400 });
  });
});
