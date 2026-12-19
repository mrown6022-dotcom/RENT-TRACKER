import { compare, hash } from 'bcryptjs';

const PASSWORD_ROUNDS = 12;
const TOKEN_ROUNDS = 10;

export function hashPassword(password: string): Promise<string> {
  return hash(password, PASSWORD_ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return compare(password, passwordHash);
}

export function hashToken(token: string): Promise<string> {
  return hash(token, TOKEN_ROUNDS);
}

export function verifyTokenHash(token: string, tokenHash: string): Promise<boolean> {
  return compare(token, tokenHash);
}
