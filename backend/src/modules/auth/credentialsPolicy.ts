/**
 * Regole su username e password, raccolte in un unico punto.
 * Le funzioni restituiscono l'elenco dei requisiti non rispettati (vuoto se il valore è valido),
 * così il client riceve in un'unica risposta tutto ciò che deve correggere.
 */
export const USERNAME_RULES = { minLength: 3, maxLength: 30 };
export const PASSWORD_RULES = { minLength: 8, maxLength: 72 }; // bcrypt considera al massimo 72 byte

export function validateUsername(username: unknown): string[] {
  if (typeof username !== "string") return ["username obbligatorio"];
  const problems: string[] = [];
  if (username.length < USERNAME_RULES.minLength || username.length > USERNAME_RULES.maxLength) {
    problems.push(`username: da ${USERNAME_RULES.minLength} a ${USERNAME_RULES.maxLength} caratteri`);
  }
  if (!/^[A-Za-z0-9._-]+$/.test(username)) {
    problems.push("username: solo lettere, numeri, punto, trattino e underscore");
  }
  return problems;
}

export function validatePassword(password: unknown): string[] {
  if (typeof password !== "string") return ["password obbligatoria"];
  const problems: string[] = [];
  if (password.length < PASSWORD_RULES.minLength) {
    problems.push(`password: almeno ${PASSWORD_RULES.minLength} caratteri`);
  }
  if (password.length > PASSWORD_RULES.maxLength) {
    problems.push(`password: al massimo ${PASSWORD_RULES.maxLength} caratteri`);
  }
  if (!/[A-Za-z]/.test(password)) problems.push("password: almeno una lettera");
  if (!/[0-9]/.test(password)) problems.push("password: almeno un numero");
  if (/\s/.test(password)) problems.push("password: senza spazi");
  return problems;
}
