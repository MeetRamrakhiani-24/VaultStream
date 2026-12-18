export enum UserRole {
  ADMIN = "ADMIN",
  EDITOR = "EDITOR",
  VIEWER = "VIEWER",
}

export interface IUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export const FILE_STATUSES = ["ACTIVE", "ARCHIVED"] as const;
export type FileStatus = (typeof FILE_STATUSES)[number];

export interface IFile {
  id: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  status: FileStatus;
  tags: string[];
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type IFileRecord = IFile;

export enum AuditAction {
  USER_REGISTER = "USER_REGISTER",
  USER_LOGIN = "USER_LOGIN",
  LOGIN_FAILED = "LOGIN_FAILED",
  FILE_UPLOAD = "FILE_UPLOAD",
  FILE_DOWNLOAD = "FILE_DOWNLOAD",
  FILE_UPDATE = "FILE_UPDATE",
  FILE_DELETE = "FILE_DELETE",
}

export type AuditMetadata = Readonly<Record<string, string | number | boolean | null>>;

export interface IAuditEntry {
  id: string;
  action: AuditAction;
  actorId: string | null;
  targetId: string | null;
  ipAddress: string;
  metadata: AuditMetadata;
  timestamp: string;
}

export type IAuditLog = IAuditEntry;
