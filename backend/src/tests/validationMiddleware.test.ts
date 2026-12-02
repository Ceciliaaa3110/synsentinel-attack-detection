import validationMiddleware from "../shared/middleware/validationMiddleware";

describe("validationMiddleware", () => {
  let req: any;
  let res: any;
  let next: jest.Mock;

  beforeEach(() => {
    req = {
      body: {
        sourceIp: "192.168.1.1",
        packets: 100,
        bytes: 50000,
        synPacketsCount: 0
      }
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };

    next = jest.fn();
  });

  test("deve chiamare next se tutti i campi sono presenti", () => {
    validationMiddleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  test("deve restituire errore 400 se manca un campo", () => {
    delete req.body.bytes;

    validationMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "Campi mancanti"
    });
    expect(next).not.toHaveBeenCalled();
  });
});
describe("validationMiddleware – valori non validi", () => {
  const res: any = {};
  let next: jest.Mock;
  const valid = { sourceIp: "192.168.1.1", packets: 100, bytes: 50000, synPacketsCount: 5 };

  beforeEach(() => {
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn();
    next = jest.fn();
  });

  test.each([
    ["IP non valido", { ...valid, sourceIp: "non-un-ip" }],
    ["pacchetti negativi", { ...valid, packets: -1 }],
    ["byte non interi", { ...valid, bytes: 10.5 }],
    ["numero passato come stringa", { ...valid, packets: "100" }],
    ["più SYN che pacchetti", { ...valid, synPacketsCount: 200 }],
  ])("%s: errore 400", (_caso: string, body: any) => {
    validationMiddleware({ body } as any, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: "Valori non validi" }));
    expect(next).not.toHaveBeenCalled();
  });
});
