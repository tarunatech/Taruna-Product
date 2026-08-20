import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import { config } from '../src/config';
import { ApiResponse } from '../src/common/responses/apiResponse';
import { NotFoundError, BadRequestError, ConflictError, ValidationError } from '../src/common/errors/HttpErrors';
import { mapDatabaseError } from '../src/common/errors/databaseErrorMapper';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

describe('Phase 1 — Backend Foundation Tests', () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://localhost:${address.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('Configuration & Environment', () => {
    it('should have valid centralized configuration loaded', () => {
      assert.ok(config.app.name);
      assert.ok(config.app.apiPrefix);
      assert.ok(config.database.url);
      assert.ok(config.cors.origin);
      assert.equal(typeof config.app.port, 'number');
    });
  });

  describe('Health Endpoints', () => {
    it('GET /health should return 200 OK with system status', async () => {
      const res = await fetch(`${baseUrl}/health`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.status, 'UP');
      assert.ok(json.data.environment);
      assert.ok(json.timestamp);
    });

    it('GET /health/live should return 200 OK with alive status', async () => {
      const res = await fetch(`${baseUrl}/health/live`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.status, 'alive');
    });

    it('GET /health/ready should respond with JSON status', async () => {
      const res = await fetch(`${baseUrl}/health/ready`);
      // Status code is either 200 (DB connected) or 503 (DB offline in test environment)
      assert.ok(res.status === 200 || res.status === 503);

      const json = await res.json() as any;
      if (res.status === 200) {
        assert.equal(json.success, true);
        assert.equal(json.data.status, 'ready');
      } else {
        assert.equal(json.success, false);
        assert.equal(json.error.code, StandardErrorCode.SERVICE_UNAVAILABLE);
      }
    });
  });

  describe('Request ID & Security Headers', () => {
    it('should generate an X-Request-ID if none is provided', async () => {
      const res = await fetch(`${baseUrl}/health`);
      const requestId = res.headers.get('x-request-id');
      assert.ok(requestId, 'X-Request-ID header should be present');
      assert.ok(requestId.startsWith('req_'));
    });

    it('should preserve incoming X-Request-ID header', async () => {
      const customId = 'client-custom-req-id-999';
      const res = await fetch(`${baseUrl}/health`, {
        headers: { 'X-Request-ID': customId },
      });
      const requestId = res.headers.get('x-request-id');
      assert.equal(requestId, customId);
    });

    it('should set security headers (X-Content-Type-Options, X-Frame-Options)', async () => {
      const res = await fetch(`${baseUrl}/health`);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
    });
  });

  describe('Standard 404 Route Handler', () => {
    it('GET /api/v1/non-existent-endpoint should return standard 404 JSON error', async () => {
      const res = await fetch(`${baseUrl}/api/v1/non-existent-endpoint`);
      assert.equal(res.status, 404);

      const json = await res.json() as any;
      assert.equal(json.success, false);
      assert.equal(json.statusCode, 404);
      assert.equal(json.error.code, StandardErrorCode.RESOURCE_NOT_FOUND);
      assert.ok(json.error.message.includes('does not exist'));
      assert.ok(json.timestamp);
    });
  });

  describe('Error Hierarchy & Database Error Mapping', () => {
    it('should format HttpErrors with correct status codes and error codes', () => {
      const notFound = new NotFoundError('Item not found');
      assert.equal(notFound.statusCode, 404);
      assert.equal(notFound.code, StandardErrorCode.RESOURCE_NOT_FOUND);

      const badReq = new BadRequestError('Bad input');
      assert.equal(badReq.statusCode, 400);
      assert.equal(badReq.code, StandardErrorCode.BAD_REQUEST);

      const conflict = new ConflictError('Duplicate key');
      assert.equal(conflict.statusCode, 409);
      assert.equal(conflict.code, StandardErrorCode.CONFLICT);

      const valError = new ValidationError([{ field: 'email', message: 'Invalid format' }]);
      assert.equal(valError.statusCode, 422);
      assert.equal(valError.code, StandardErrorCode.VALIDATION_ERROR);
      assert.equal(valError.details?.length, 1);
    });

    it('should map PostgreSQL 23505 unique violation to ConflictError', () => {
      const pgErr = { code: '23505', detail: 'Key (email)=(test@example.com) already exists.' };
      const mapped = mapDatabaseError(pgErr);
      assert.ok(mapped instanceof ConflictError);
      assert.equal(mapped.statusCode, 409);
      assert.equal(mapped.code, StandardErrorCode.CONFLICT);
    });

    it('should map PostgreSQL 23503 foreign key violation to BadRequestError', () => {
      const pgErr = { code: '23503', detail: 'Key (customer_id)=(123) is not present in table customers.' };
      const mapped = mapDatabaseError(pgErr);
      assert.ok(mapped instanceof BadRequestError);
      assert.equal(mapped.statusCode, 400);
      assert.equal(mapped.code, StandardErrorCode.BAD_REQUEST);
    });

    it('should map PostgreSQL 22P02 invalid UUID to BadRequestError', () => {
      const pgErr = { code: '22P02' };
      const mapped = mapDatabaseError(pgErr);
      assert.ok(mapped instanceof BadRequestError);
      assert.equal(mapped.statusCode, 400);
      assert.ok(mapped.message.includes('UUID'));
    });
  });
});
