import { UserService } from "../modules/auth/UserService";
import { Role } from "../modules/auth/Role";
import { AppError } from "../shared/errors/AppError";
import { fakeHasher } from "./fakes";

describe("UserService", () => {
  let repository: { findByUsername: jest.Mock; create: jest.Mock; findAll: jest.Mock };
  let service: UserService;

  beforeEach(() => {
    repository = {
      findByUsername: jest.fn(async (username: string) => (username === "sensore01" ? { id: 2 } : null)),
      create: jest.fn(async (username: string, passwordHash: string, role: string) => ({ id: 3, username, password: passwordHash, role })),
      findAll: jest.fn(),
    };
    service = new UserService(repository as any, fakeHasher);
  });

  test("crea un utente SENSOR, salva solo l'hash e non restituisce la password", async () => {
    const user = await service.createUser("sensore_01", "sensore2026");

    expect(user).toEqual({ id: 3, username: "sensore_01", role: Role.SENSOR });
    expect(repository.create).toHaveBeenCalledWith("sensore_01", "hashed:sensore2026", Role.SENSOR);
  });

  test("password non conforme: 400 con l'elenco dei requisiti mancanti", async () => {
    const error = await service.createUser("sensore_01", "abc").catch((e) => e);

    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(400);
    expect(error.details).toEqual(["password: almeno 8 caratteri", "password: almeno un numero"]);
    expect(repository.create).not.toHaveBeenCalled();
  });

  test("username già esistente: 409", async () => {
    await expect(service.createUser("sensore01", "password2026")).rejects.toMatchObject({ statusCode: 409 });
    expect(repository.create).not.toHaveBeenCalled();
  });
});
