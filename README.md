# VaultStream



**VaultStream** is a multi-user File Storage and Audit Log Management Platform built with **TypeScript**, **Node.js**, **Express.js**, and **EJS**—engineered with zero external databases, relying entirely on Node.js native streams, filesystem persistence, and event-driven logging.



## Key Highlights

* **Strict TypeScript (`strict: true`):** Zero `any` types across the codebase, leveraging `unknown` with custom type guards (`isAppError`) and method decorators (`@LogExecution`).

* **True Streaming & Buffer Inspection:** Streams 50MB+ file uploads and downloads with flat memory usage while inspecting initial `Buffer` magic bytes to reject executable binaries (`MZ`, `ELF`, Mach-O).

* **Concurrency-Safe Filesystem Storage:** Implements an in-memory Promise write-queue (mutex) over async `fs/promises` for `users.json` and `files.json`, paired with soft deletes (`ACTIVE`, `ARCHIVED`, `DELETED`).

* **Event-Driven Audit Trail:** Uses Node's `EventEmitter` to decouple HTTP handlers from asynchronous NDJSON appends to `storage/audit.log`, queried line-by-line via `readline`.

* **Security & Operational Resilience:** Includes `crypto.scrypt` password hashing, JWT authentication, role-based access control (`ADMIN`, `EDITOR`, `VIEWER`), a custom closure-based IP rate limiter, and native `http.createServer` graceful shutdown (`SIGINT`/`SIGTERM`).



## Architecture Diagrams

* **High-Level Design (HLD):** ![VaultStream HLD](./docs/hld.svg)

* **Low-Level Design (LLD):** ![VaultStream LLD](./docs/lld.svg)