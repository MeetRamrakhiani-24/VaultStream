import { UserRepository } from "../repositories/user.repository";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../errors/app-error";
import { AuditAction, IUser, UserRole } from "../types/models";
import { hashPassword, verifyPassword } from "../utils/password";
import { signAccessToken } from "../utils/jwt";
import { recordAudit } from "./audit.service";
import { LogExecution } from "../decorators/log-execution";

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
  ipAddress: string;
}

export interface LoginInput {
  email: string;
  password: string;
  ipAddress: string;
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

  @LogExecution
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

    recordAudit({
      action: AuditAction.USER_REGISTER,
      actorId: user.id,
      targetId: user.id,
      ipAddress: input.ipAddress,
      metadata: { email: user.email, role: user.role },
    });

    const publicUser = this.toPublicUser(user);
    const token = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return { user: publicUser, token };
  }

  @LogExecution
  async login(input: LoginInput): Promise<AuthResult> {
    const email = input.email.trim();

    if (!email || !input.password) {
      this.recordLoginFailure(email, input.ipAddress, "missing_credentials");
      throw new UnauthorizedError("Invalid email or password");
    }

    const user = await this.userRepository.findByEmail(email);

    if (!user) {
      this.recordLoginFailure(email, input.ipAddress, "unknown_email");
      throw new UnauthorizedError("Invalid email or password");
    }

    const passwordMatches = await verifyPassword(
      input.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      this.recordLoginFailure(email, input.ipAddress, "wrong_password");
      throw new UnauthorizedError("Invalid email or password");
    }

    recordAudit({
      action: AuditAction.USER_LOGIN,
      actorId: user.id,
      targetId: user.id,
      ipAddress: input.ipAddress,
      metadata: { email: user.email, role: user.role },
    });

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

  private recordLoginFailure(email: string, ipAddress: string, reason: string): void {
    recordAudit({
      action: AuditAction.LOGIN_FAILED,
      actorId: null,
      targetId: null,
      ipAddress,
      metadata: { email, reason },
    });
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
