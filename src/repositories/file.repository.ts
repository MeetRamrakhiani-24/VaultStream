import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { env } from "../config/env";
import { JsonStore } from "../storage/json-storage";
import { IFile } from "../types/models";

export interface CreateFileInput {
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
}

export class FileRepository {
  private readonly store: JsonStore<IFile>;

  constructor(filePath: string = join(env.storageDir, "files.json")) {
    this.store = new JsonStore<IFile>(filePath);
  }

  async create(input: CreateFileInput): Promise<IFile> {
    const createdFile: IFile = {
      id: randomUUID(),
      originalName: input.originalName,
      storedName: input.storedName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      uploadedBy: input.uploadedBy,
      createdAt: new Date().toISOString(),
    };

    await this.store.update((files) => [...files, createdFile]);
    return createdFile;
  }

  async findAll(): Promise<IFile[]> {
    return this.store.readAll();
  }

  async findById(id: string): Promise<IFile | undefined> {
    const files = await this.store.readAll();
    return files.find((file) => file.id === id);
  }

  async deleteById(id: string): Promise<IFile | undefined> {
    let deletedFile: IFile | undefined;

    await this.store.update((files) => {
      deletedFile = files.find((file) => file.id === id);

      if (!deletedFile) {
        return files;
      }

      return files.filter((file) => file.id !== id);
    });

    return deletedFile;
  }
}
