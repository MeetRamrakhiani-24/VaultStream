import { UserRepository } from "../repositories/user.repository";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../errors/app-error";
import { IUser, UserRole } from "../types/models";
import { hashPassword, verifyPassword } from "../utils/password";
import { signAccessToken } from "../utils/jwt";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (value === UserRole.ADMIN ||
      value === UserRole.EDITOR ||
      value === UserRole.VIEWER)
  );
}

export class AuthService {
  constructor(private readonly userRepository: UserRepository) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const name = input.name.trim();
    const email = input.email.trim();

    if (name.length < 2) {
      throw new ValidationError("Name must be at least 2 characters");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ValidationError("A valid email address is required");
    }

    if (input.password.length < 8) {
      throw new ValidationError("Password must be at least 8 characters");
    }

    const role = input.role ?? UserRole.VIEWER;

    if (!isUserRole(role)) {
      throw new ValidationError("Invalid user role");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.userRepository.create({
      name,
      email,
      passwordHash,
      role,
    });
    const publicUser = this.toPublicUser(user);
    const token = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return { user: publicUser, token };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = input.email.trim();

    if (!email || !input.password) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const user = await this.userRepository.findByEmail(email);

    if (!user) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const passwordMatches = await verifyPassword(
      input.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const publicUser = this.toPublicUser(user);
    const token = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return { user: publicUser, token };
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new NotFoundError("User not found");
    }

    return this.toPublicUser(user);
  }

  private toPublicUser(user: IUser): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
