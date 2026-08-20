# ADR 007: Unified Storage Abstraction Layer (FileService)

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
Various business modules need to store binary files (Sales quotations, Invoice PDFs, HR documents, CRM attachments). If individual teams install disparate storage libraries (AWS S3, MinIO, Multer local storage), configuration management and tenant data isolation become fragmented.

---

## Decision
We create a **Centralized Platform Storage Abstraction (`FileService`)**:
1. Business modules only consume `IFileService` methods: `upload(...)`, `getMetadata(...)`, `getSignedUrl(...)`, `downloadStream(...)`, and `delete(...)`.
2. The Platform tracks all file metadata in the `files` table, partitioned by `organization_id`.
3. The underlying storage driver (Local disk in development, AWS S3 / MinIO in production) is swappable via platform configuration without changing module code.

---

## Alternatives Considered
- **Direct Cloud SDKs in Business Modules:** Allowing modules to import `@aws-sdk/client-s3`. Causes vendor lock-in and bypasses central tenant permission verification.

---

## Reason
Centralized storage abstraction guarantees strict tenant isolation, automated audit logging of downloads/uploads, unified MIME validation, and virus scanning.

---

## Consequences
- **Positive:** Uniform file handling across all modules, secure signed URL generation, single point of configuration.
- **Negative:** File streaming passes through platform abstraction middleware.
