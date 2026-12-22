import bcrypt from "bcrypt";
import { ValidationError } from "../errors/app-error";

const SALT_ROUNDS = 10;
const MAX_BCRYPT_PASSWORD_BYTES = 72;

export async function hashPassword(plainPassword: string): Promise<string> {
  if (Buffer.byteLength(plainPassword, "utf8") > MAX_BCRYPT_PASSWORD_BYTES) {
    throw new ValidationError("Password must not exceed 72 bytes");
  }

  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  if (Buffer.byteLength(plainPassword, "utf8") > MAX_BCRYPT_PASSWORD_BYTES) {
    return false;
  }

  return bcrypt.compare(plainPassword, passwordHash);
}