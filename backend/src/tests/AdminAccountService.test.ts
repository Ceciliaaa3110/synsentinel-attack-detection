import { AdminAccountService } from "../modules/auth/AdminAccountService";
import { Role } from "../modules/auth/Role";
import { fakeHasher } from "./fakes";

describe("AdminAccountService (creazione amministratori da script)", () => {
  let repository: { findByUsername: jest.Mock; create: jest.Mock; findAll: jest.Mock };
  let service: AdminAccountService;

  beforeEach(() => {
    repository = {
      findByUsername: jest.fn(async (username: string) => (username === "admin" ? { id: 1 } : null)),
      create: jest.fn(async (username: string, passwordHash: string, role: string) => ({ id: 4, username, password: passwordHash, role })),
      findAll: jest.fn(),
    };
    service = new AdminAccountService(repository as any, fakeHasher);
  });

  test("crea un utente con ruolo ADMIN e salva solo l'hash", async () => {
    const admin = await service.createAdmin("tecnico", "tecnico2026");

    expect(admin).toEqual({ id: 4, username: "tecnico", role: Role.ADMIN });
    expect(repository.create).toHaveBeenCalledWith("tecnico", "hashed:tecnico2026", Role.ADMIN);
  });

  test("applica gli stessi requisiti sulle password degli utenti", async () => {
    await expect(service.createAdmin("tecnico", "debole")).rejects.toMatchObject({ statusCode: 400 });
    expect(repository.create).not.toHaveBeenCalled();
  });

  test("username già in uso: 409", async () => {
    await expect(service.createAdmin("admin", "admin2026")).rejects.toMatchObject({ statusCode: 409 });
  });

  test("exists indica se lo username è già registrato", async () => {
    expect(await service.exists("admin")).toBe(true);
    expect(await service.exists("nuovo")).toBe(false);
  });
});
