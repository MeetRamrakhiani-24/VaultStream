import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";

function serializeRecords<T>(records: T[]): string {
  const serialized = JSON.stringify(records, null, 2);

  if (typeof serialized !== "string") {
    throw new TypeError("Unable to serialize JSON store records");
  }

  return `${serialized}\n`;
}

export class JsonStore<T> {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async readAll(): Promise<T[]> {
    const contents = await readFile(this.filePath, "utf8");
    const parsed: unknown = JSON.parse(contents) as unknown;

    if (!Array.isArray(parsed)) {
      throw new TypeError(`JSON store must contain an array: ${this.filePath}`);
    }

    return parsed as T[];
  }

  writeAll(records: T[]): Promise<void> {
    const contents = serializeRecords(records);
    return this.enqueueWrite(() => this.writeAtomically(contents));
  }

  update(mutator: (current: T[]) => T[] | Promise<T[]>): Promise<T[]> {
    return this.enqueueWrite(async () => {
      const current = await this.readAll();
      const updated = await mutator(current);
      await this.writeAtomically(serializeRecords(updated));
      return updated;
    });
  }

  private enqueueWrite<TResult>(
    operation: () => Promise<TResult>,
  ): Promise<TResult> {
    const operationPromise = this.writeQueue.then(operation);
    this.writeQueue = operationPromise.then(
      () => undefined,
      () => undefined,
    );

    return operationPromise;
  }

  private async writeAtomically(contents: string): Promise<void> {
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;

    try {
      await writeFile(temporaryPath, contents, {
        encoding: "utf8",
        flag: "wx",
      });
      await rename(temporaryPath, this.filePath);
    } catch (error: unknown) {
      try {
        await rm(temporaryPath, { force: true });
      } catch (cleanupError: unknown) {
        throw new AggregateError(
          [error, cleanupError],
          `JSON store write and temporary-file cleanup failed: ${this.filePath}`,
        );
      }

      throw error;
    }
  }
}