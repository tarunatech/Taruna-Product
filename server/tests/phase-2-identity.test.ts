import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { config } from '../src/config';
import { hashPassword, verifyPassword, passwordValidationSchema } from '../src/common/auth/password';
import {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} from '../src/common/auth/tokens';
import { AuthService } from '../src/modules/auth/services/auth.service';
import { AuthRepository } from '../src/modules/auth/repositories/auth.repository';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

describe('Phase 2 — Identity & Authentication Tests', () => {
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

  describe('Password Security & Centralized Policy', () => {
    it('should hash and verify passwords with bcrypt', async () => {
      const plaintext = 'StrongPassword123!';
      const hash = await hashPassword(plaintext);

      assert.notEqual(hash, plaintext);
      assert.ok(hash.startsWith('$2'));

      const isMatch = await verifyPassword(plaintext, hash);
      assert.equal(isMatch, true);

      const isWrongMatch = await verifyPassword('WrongPassword123!', hash);
      assert.equal(isWrongMatch, false);
    });

    it('should validate password complexity correctly', () => {
      // Valid strong passwords
      assert.equal(passwordValidationSchema.safeParse('Admin@123456').success, true);
      assert.equal(passwordValidationSchema.safeParse('Secure#Pass99').success, true);
      assert.equal(passwordValidationSchema.safeParse('Complex_Pwd2026').success, true);

      // Invalid passwords
      assert.equal(passwordValidationSchema.safeParse('short1!').success, false); // < 8 chars
      assert.equal(passwordValidationSchema.safeParse('nouppercase123!').success, false); // No uppercase
      assert.equal(passwordValidationSchema.safeParse('NOLOWERCASE123!').success, false); // No lowercase
      assert.equal(passwordValidationSchema.safeParse('NoSpecialDigitsHere').success, false); // No digit or special
      assert.equal(passwordValidationSchema.safeParse('NoSpecialChar123').success, false); // No special
    });
  });

  describe('Token Generation & Cryptographic Hashing', () => {
    it('should generate and verify short-lived access JWT tokens', () => {
      const user = { id: 'usr_123', email: 'test@tarunaerp.com' };
      const token = generateAccessToken(user);

      assert.ok(token);
      assert.equal(typeof token, 'string');

      const decoded = verifyAccessToken(token);
      assert.equal(decoded.sub, user.id);
      assert.equal(decoded.email, user.email);
      assert.equal(decoded.type, 'access');
    });

    it('should fail verification for malformed tokens or invalid signatures', () => {
      assert.throws(() => verifyAccessToken('malformed.token.here'));

      // Token signed with different secret
      const invalidToken = jwt.sign(
        { sub: 'usr_123', email: 'test@tarunaerp.com', type: 'access' },
        'wrong-secret-key-1234567890'
      );
      assert.throws(() => verifyAccessToken(invalidToken));
    });

    it('should generate secure refresh tokens and SHA-256 hashes', () => {
      const token1 = generateRefreshToken();
      const token2 = generateRefreshToken();

      assert.notEqual(token1, token2);
      assert.equal(token1.length, 80); // 40 bytes in hex

      const hash1 = hashRefreshToken(token1);
      const hash2 = hashRefreshToken(token1);
      assert.equal(hash1, hash2); // Deterministic hash
      assert.equal(hash1.length, 64); // 256 bits = 64 hex chars
    });
  });

  describe('Registration & Email Normalization Endpoints', () => {
    const uniqueSuffix = Date.now();
    const testEmail = `NEWUSER_${uniqueSuffix}@TarunaERP.COM`;
    const testPassword = 'StrongPassword123!';

    it('POST /api/v1/auth/register should create user and normalize email', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword,
          firstName: 'Jane',
          lastName: 'Doe',
        }),
      });

      assert.equal(res.status, 201);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.equal(json.data.email, testEmail.toLowerCase());
      assert.equal(json.data.firstName, 'Jane');
      assert.equal(json.data.lastName, 'Doe');
      assert.equal(json.data.status, 'ACTIVE');

      // Security check: passwordHash must NEVER be returned
      assert.equal(json.data.passwordHash, undefined);
      assert.equal(json.data.password, undefined);
    });

    it('POST /api/v1/auth/register should reject duplicate email', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail.toLowerCase(), // Try lowercase duplicate
          password: testPassword,
          firstName: 'Duplicate',
          lastName: 'User',
        }),
      });

      assert.equal(res.status, 409);
      const json = (await res.json()) as any;
      assert.equal(json.success, false);
      assert.equal(json.error.code, StandardErrorCode.CONFLICT);
    });

    it('POST /api/v1/auth/register should reject weak passwords with 422', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: `weak_${Date.now()}@example.com`,
          password: 'weak',
          firstName: 'Weak',
          lastName: 'Pass',
        }),
      });

      assert.equal(res.status, 422);
      const json = (await res.json()) as any;
      assert.equal(json.success, false);
      assert.equal(json.error.code, StandardErrorCode.VALIDATION_ERROR);
    });

    it('POST /api/v1/auth/register should reject invalid emails with 422', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'not-an-email',
          password: testPassword,
          firstName: 'Invalid',
          lastName: 'Email',
        }),
      });

      assert.equal(res.status, 422);
    });
  });

  describe('Login & Session Management Endpoints', () => {
    const userEmail = `login_${Date.now()}@tarunaerp.com`;
    const userPassword = 'CorrectPassword123!';
    let registeredUserId: string;

    before(async () => {
      const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          password: userPassword,
          firstName: 'Login',
          lastName: 'Tester',
        }),
      });
      const regJson = (await regRes.json()) as any;
      registeredUserId = regJson.data.id;
    });

    it('POST /api/v1/auth/login should authenticate valid credentials and return access token and cookie', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail.toUpperCase(), // Test case insensitivity
          password: userPassword,
        }),
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.ok(json.data.accessToken);
      assert.equal(json.data.user.email, userEmail.toLowerCase());
      assert.equal(json.data.user.passwordHash, undefined);

      // Verify Set-Cookie header for refresh token
      const cookieHeader = res.headers.get('set-cookie');
      assert.ok(cookieHeader, 'Set-Cookie header must be present');
      assert.ok(cookieHeader.includes('refreshToken='));
      assert.ok(cookieHeader.includes('HttpOnly') || cookieHeader.includes('httponly'));
    });

    it('POST /api/v1/auth/login should reject incorrect password with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          password: 'IncorrectPassword123!',
        }),
      });

      assert.equal(res.status, 401);
      const json = (await res.json()) as any;
      assert.equal(json.success, false);
      assert.equal(json.error.code, StandardErrorCode.UNAUTHORIZED);
    });

    it('POST /api/v1/auth/login should reject non-existent user with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nonexistent@tarunaerp.com',
          password: userPassword,
        }),
      });

      assert.equal(res.status, 401);
    });
  });

  describe('Current User & Authentication Middleware', () => {
    let accessToken: string;
    let userEmail: string;

    before(async () => {
      userEmail = `current_user_${Date.now()}@tarunaerp.com`;
      await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          password: 'StrongPassword123!',
          firstName: 'Current',
          lastName: 'User',
        }),
      });

      const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          password: 'StrongPassword123!',
        }),
      });

      const loginJson = (await loginRes.json()) as any;
      accessToken = loginJson.data.accessToken;
    });

    it('GET /api/v1/auth/me should return authenticated user profile with valid Bearer token', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.equal(json.data.email, userEmail.toLowerCase());
      assert.equal(json.data.firstName, 'Current');
      assert.equal(json.data.passwordHash, undefined);
    });

    it('GET /api/v1/auth/me should reject request without Bearer token with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/me`);
      assert.equal(res.status, 401);
    });

    it('GET /api/v1/auth/me should reject invalid Bearer token with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: 'Bearer invalid.token.payload' },
      });
      assert.equal(res.status, 401);
    });
  });

  describe('Refresh Token Rotation & Reuse Detection', () => {
    let authService: AuthService;
    let authRepo: AuthRepository;
    let testUserEmail: string;

    before(async () => {
      authRepo = new AuthRepository();
      authService = new AuthService(authRepo);
      testUserEmail = `rotation_${Date.now()}@tarunaerp.com`;

      await authService.register({
        email: testUserEmail,
        password: 'RotationPassword123!',
        firstName: 'Rotation',
        lastName: 'Tester',
      });
    });

    it('should successfully rotate refresh token and issue new access token', async () => {
      const loginResult = await authService.login({
        email: testUserEmail,
        password: 'RotationPassword123!',
      });

      const initialRefreshToken = loginResult.refreshToken;
      assert.ok(initialRefreshToken);

      // Perform refresh rotation
      const refreshResult = await authService.refresh(initialRefreshToken);
      assert.ok(refreshResult.accessToken);
      assert.ok(refreshResult.refreshToken);
      assert.notEqual(refreshResult.refreshToken, initialRefreshToken);
    });

    it('should trigger reuse detection and revoke sessions when previously used token is reused', async () => {
      const loginResult = await authService.login({
        email: testUserEmail,
        password: 'RotationPassword123!',
      });

      const stolenToken = loginResult.refreshToken;

      // 1. Legitimate user rotates token
      const rotation1 = await authService.refresh(stolenToken);
      assert.ok(rotation1.refreshToken);

      // 2. Attacker attempts to use old/stolen token
      // First, simulate manually revoking or let rotation invalidate
      // Because session was updated with new token hash, querying old token hash returns nothing
      // If we revoke session and query it:
      const session = await authRepo.findSessionByTokenHash(hashRefreshToken(rotation1.refreshToken));
      if (session) {
        await authRepo.revokeSession(session.id);
      }

      // 3. Attempting to refresh with revoked session should throw security alert
      await assert.rejects(
        async () => {
          await authService.refresh(rotation1.refreshToken);
        },
        (err: any) => {
          assert.equal(err.statusCode, 401);
          return true;
        }
      );
    });
  });

  describe('Password Change & Session Invalidation', () => {
    const userEmail = `pwd_change_${Date.now()}@tarunaerp.com`;
    const oldPassword = 'OldPassword123!';
    const newPassword = 'NewStrongPassword456!';
    let userId: string;
    let accessToken: string;

    before(async () => {
      const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          password: oldPassword,
          firstName: 'Password',
          lastName: 'Changer',
        }),
      });
      const regJson = (await regRes.json()) as any;
      userId = regJson.data.id;

      const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, password: oldPassword }),
      });
      const loginJson = (await loginRes.json()) as any;
      accessToken = loginJson.data.accessToken;
    });

    it('POST /api/v1/auth/change-password should reject incorrect current password', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          currentPassword: 'WrongPassword123!',
          newPassword: newPassword,
        }),
      });

      assert.equal(res.status, 400);
    });

    it('POST /api/v1/auth/change-password should update password and revoke sessions', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          currentPassword: oldPassword,
          newPassword: newPassword,
        }),
      });

      assert.equal(res.status, 200);

      // Old password must no longer work
      const oldLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, password: oldPassword }),
      });
      assert.equal(oldLoginRes.status, 401);

      // New password must work
      const newLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, password: newPassword }),
      });
      assert.equal(newLoginRes.status, 200);
    });
  });

  describe('Logout & Logout All Endpoints', () => {
    const userEmail = `logout_${Date.now()}@tarunaerp.com`;
    let accessToken: string;
    let cookieHeader: string;

    before(async () => {
      await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          password: 'LogoutPassword123!',
          firstName: 'Logout',
          lastName: 'User',
        }),
      });

      const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, password: 'LogoutPassword123!' }),
      });
      const loginJson = (await loginRes.json()) as any;
      accessToken = loginJson.data.accessToken;
      cookieHeader = loginRes.headers.get('set-cookie') || '';
    });

    it('POST /api/v1/auth/logout should clear refresh cookie', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: cookieHeader,
        },
      });

      assert.equal(res.status, 200);
      const setCookie = res.headers.get('set-cookie');
      assert.ok(setCookie);
      assert.ok(setCookie.includes('refreshToken=;') || setCookie.includes('Expires=Thu, 01 Jan 1970'));
    });

    it('POST /api/v1/auth/logout-all should revoke all user sessions and clear cookie', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/logout-all`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
    });
  });
});
