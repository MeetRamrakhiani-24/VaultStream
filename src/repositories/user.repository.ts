import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { env } from "../config/env";
import { DuplicateError } from "../errors/app-error";
import { JsonStore } from "../storage/json-storage";
import { IUser, UserRole } from "../types/models";

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class UserRepository {
  private readonly store: JsonStore<IUser>;

  constructor(filePath: string = join(env.storageDir, "users.json")) {
    this.store = new JsonStore<IUser>(filePath);
  }

  async findByEmail(email: string): Promise<IUser | undefined> {
    const normalized = normalizeEmail(email);
    const users = await this.store.readAll();
    return users.find((user) => normalizeEmail(user.email) === normalized);
  }

  async findById(id: string): Promise<IUser | undefined> {
    const users = await this.store.readAll();
    return users.find((user) => user.id === id);
  }

  async create(input: CreateUserInput): Promise<IUser> {
    const normalizedEmail = normalizeEmail(input.email);

    const createdUser: IUser = {
      id: randomUUID(),
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: new Date().toISOString(),
    };

    await this.store.update((users) => {
      const exists = users.some(
        (user) => normalizeEmail(user.email) === normalizedEmail,
      );

      if (exists) {
        throw new DuplicateError("Email already registered");
      }

      return [...users, createdUser];
    });

    return createdUser;
  }

    async findAll(): Promise<IUser[]> {
    return this.store.readAll();
  }
}