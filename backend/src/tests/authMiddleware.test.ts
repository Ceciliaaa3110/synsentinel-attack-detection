import jwt from "jsonwebtoken";
import createAuthMiddleware from "../shared/middleware/authMiddleware";
import { createTestKeys } from "./fakes";

describe("authMiddleware (verifica con chiave pubblica)", () => {
  const keys = createTestKeys();
  const middleware = createAuthMiddleware(keys.publicKey);
  let res: any;
  let next: jest.Mock;

  const requestWith = (authorization?: string): any => ({ headers: authorization ? { authorization } : {} });

  beforeEach(() => {
    res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    next = jest.fn();
  });

  test("token RS256 valido: next() e req.user valorizzato", () => {
    const token = jwt.sign({ username: "sensore01", role: "SENSOR" }, keys.privateKey, { algorithm: "RS256" });
    const req = requestWith(`Bearer ${token}`);

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toMatchObject({ username: "sensore01", role: "SENSOR" });
  });

  test("token mancante: 401", () => {
    middleware(requestWith(), res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test("token firmato con un'altra chiave privata: 401", () => {
    const forged = jwt.sign({ role: "ADMIN" }, createTestKeys().privateKey, { algorithm: "RS256" });

    middleware(requestWith(`Bearer ${forged}`), res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test("token HS256 (chiave simmetrica): rifiutato anche se ben formato", () => {
    const hs256 = jwt.sign({ role: "ADMIN" }, "una-chiave-qualsiasi", { algorithm: "HS256" });

    middleware(requestWith(`Bearer ${hs256}`), res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
