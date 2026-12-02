import bcrypt from "bcrypt";

/**
 * Astrazione per il calcolo e la verifica dell'hash delle password.
 * I servizi dipendono dall'interfaccia, non da bcrypt: nei test si può usare un'implementazione veloce.
 */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  compare(password: string, hash: string): Promise<boolean>;
}

export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly saltRounds: number = 10) {}

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.saltRounds);
  }

  compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
