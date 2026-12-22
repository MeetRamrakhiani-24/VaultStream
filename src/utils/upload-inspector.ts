import { Transform, type TransformCallback } from "node:stream";
import { PayloadTooLargeError, ValidationError } from "../errors/app-error";

interface ExecutableSignature {
  readonly name: string;
  readonly bytes: Buffer;
}

const EXECUTABLE_SIGNATURES: readonly ExecutableSignature[] = [
  { name: "Windows executable (MZ)", bytes: Buffer.from([0x4d, 0x5a]) },
  { name: "ELF executable", bytes: Buffer.from([0x7f, 0x45, 0x4c, 0x46]) },
];

const HEAD_LENGTH = 4;

export function findExecutableSignature(head: Buffer): string | undefined {
  for (const signature of EXECUTABLE_SIGNATURES) {
    if (
      head.length >= signature.bytes.length &&
      head.subarray(0, signature.bytes.length).equals(signature.bytes)
    ) {
      return signature.name;
    }
  }

  return undefined;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export class UploadInspector extends Transform {
  private head: Buffer = Buffer.alloc(0);
  private headInspected = false;
  private bytesSeen = 0;

  constructor(private readonly maxBytes: number) {
    super();
  }

  _transform(chunk: Buffer, _encoding: BufferEncoding, callback: TransformCallback): void {
    try {
      this.bytesSeen += chunk.length;

      if (this.bytesSeen > this.maxBytes) {
        throw new PayloadTooLargeError(
          `File exceeds maximum allowed size of ${this.maxBytes} bytes`,
        );
      }

      if (!this.headInspected) {
        this.head = Buffer.concat([this.head, chunk.subarray(0, HEAD_LENGTH)]).subarray(0, HEAD_LENGTH);

        if (this.head.length >= HEAD_LENGTH) {
          this.inspectHead();
        }
      }

      callback(null, chunk);
    } catch (error: unknown) {
      callback(toError(error));
    }
  }

  _flush(callback: TransformCallback): void {
    try {
      if (!this.headInspected) {
        this.inspectHead();
      }

      callback();
    } catch (error: unknown) {
      callback(toError(error));
    }
  }

  private inspectHead(): void {
    this.headInspected = true;
    const signature = findExecutableSignature(this.head);

    if (signature !== undefined) {
      throw new ValidationError(`Executable files are not allowed: ${signature}`);
    }
  }
}
