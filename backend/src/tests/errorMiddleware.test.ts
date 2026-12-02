import errorMiddleware from "../shared/middleware/errorMiddleware";
import { AppError } from "../shared/errors/AppError";

describe("errorMiddleware", () => {
  let res: any;

  beforeEach(() => {
    res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  test("AppError: usa il codice di stato e il messaggio dell'errore", () => {
    errorMiddleware(AppError.unauthorized("Credenziali non valide"), {} as any, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "Credenziali non valide" });
  });

  test("AppError con dettagli: li include nella risposta", () => {
    errorMiddleware(AppError.badRequest("Credenziali non conformi ai requisiti", ["password: almeno un numero"]), {} as any, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Credenziali non conformi ai requisiti", details: ["password: almeno un numero"] });
  });

  test("errore imprevisto: 500 con messaggio generico", () => {
    errorMiddleware(new Error("dettaglio interno"), {} as any, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Errore interno del server" });
  });
});
