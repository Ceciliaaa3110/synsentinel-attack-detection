import { validatePassword, validateUsername } from "../modules/auth/credentialsPolicy";

describe("credentialsPolicy", () => {
  test.each(["sensore2026", "admin123", "Negozio.Fermo-1"])("password valida: %s", (password: string) => {
    expect(validatePassword(password)).toEqual([]);
  });

  test("password troppo corta", () => {
    expect(validatePassword("ab1")).toContain("password: almeno 8 caratteri");
  });

  test("password senza numeri", () => {
    expect(validatePassword("solamentelettere")).toContain("password: almeno un numero");
  });

  test("password senza lettere", () => {
    expect(validatePassword("12345678")).toContain("password: almeno una lettera");
  });

  test("password con spazi", () => {
    expect(validatePassword("pass word 1")).toContain("password: senza spazi");
  });

  test("password assente o non testuale", () => {
    expect(validatePassword(undefined)).toEqual(["password obbligatoria"]);
    expect(validatePassword(12345678)).toEqual(["password obbligatoria"]);
  });

  test("più problemi insieme vengono segnalati tutti", () => {
    expect(validatePassword("abc")).toEqual(["password: almeno 8 caratteri", "password: almeno un numero"]);
  });

  test.each(["sensore01", "sensore_01", "negozio.fermo"])("username valido: %s", (username: string) => {
    expect(validateUsername(username)).toEqual([]);
  });

  test("username con caratteri non ammessi", () => {
    expect(validateUsername("mario rossi!")).toContain("username: solo lettere, numeri, punto, trattino e underscore");
  });

  test("username troppo corto", () => {
    expect(validateUsername("ab")).toContain("username: da 3 a 30 caratteri");
  });
});
