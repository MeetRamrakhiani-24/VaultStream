import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { env } from "../config/env";
import { JsonStore } from "../storage/json-storage";
import { FileStatus, IFile } from "../types/models";

export interface CreateFileInput {
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  tags: string[];
  uploadedBy: string;
}

// Records written before Milestone 3 have no status, tags, or updatedAt.
interface StoredFileRecord extends Omit<IFile, "status" | "tags" | "updatedAt"> {
  status?: FileStatus;
  tags?: string[];
  updatedAt?: string;
}

function toFileRecord(stored: StoredFileRecord): IFile {
  return {
    ...stored,
    status: stored.status ?? "ACTIVE",
    tags: stored.tags ?? [],
    updatedAt: stored.updatedAt ?? stored.createdAt,
  };
}

export class FileRepository {
  private readonly store: JsonStore<StoredFileRecord>;

  constructor(filePath: string = join(env.storageDir, "files.json")) {
    this.store = new JsonStore<StoredFileRecord>(filePath);
  }

  async create(input: CreateFileInput): Promise<IFile> {
    const now = new Date().toISOString();
    const createdFile: IFile = {
      id: randomUUID(),
      originalName: input.originalName,
      storedName: input.storedName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      status: "ACTIVE",
      tags: input.tags,
      uploadedBy: input.uploadedBy,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await this.store.update((files) => [...files, createdFile]);
    return createdFile;
  }

  async findAll(): Promise<IFile[]> {
    const records = await this.store.readAll();
    return records.map(toFileRecord);
  }

  async findById(id: string): Promise<IFile | undefined> {
    const records = await this.store.readAll();
    const match = records.find((record) => record.id === id);
    return match ? toFileRecord(match) : undefined;
  }

  async updateById(id: string, mutate: (file: IFile) => IFile): Promise<IFile | undefined> {
    let updated: IFile | undefined;

    await this.store.update((records) =>
      records.map((record) => {
        if (record.id !== id) {
          return record;
        }

        updated = mutate(toFileRecord(record));
        return updated;
      }),
    );

    return updated;
  }

  async deleteById(id: string): Promise<IFile | undefined> {
    let deletedFile: IFile | undefined;

    await this.store.update((records) => {
      const match = records.find((record) => record.id === id);

      if (!match) {
        return records;
      }

      deletedFile = toFileRecord(match);
      return records.filter((record) => record.id !== id);
    });

    return deletedFile;
  }
}
