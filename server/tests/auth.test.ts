import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema, loginSchema, changePasswordSchema } from '../src/modules/auth/validators/auth.validator';
import { createOrganizationSchema } from '../src/modules/organization/validators/organization.validator';

describe('Auth & Organization Validation Unit Tests', () => {
  it('should validate valid registration input', () => {
    const result = registerSchema.safeParse({
      email: 'john.doe@example.com',
      password: 'StrongPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.email, 'john.doe@example.com');
      assert.equal(result.data.firstName, 'John');
      assert.equal(result.data.lastName, 'Doe');
    }
  });

  it('should reject invalid registration input', () => {
    const invalidEmail = registerSchema.safeParse({
      email: 'invalid-email',
      password: 'StrongPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    });
    assert.equal(invalidEmail.success, false);

    const weakPassword = registerSchema.safeParse({
      email: 'john@example.com',
      password: '123',
      firstName: 'John',
      lastName: 'Doe',
    });
    assert.equal(weakPassword.success, false);
  });

  it('should validate login input', () => {
    const valid = loginSchema.safeParse({
      email: 'user@example.com',
      password: 'Password123!',
    });
    assert.equal(valid.success, true);

    const missingPassword = loginSchema.safeParse({
      email: 'user@example.com',
      password: '',
    });
    assert.equal(missingPassword.success, false);
  });

  it('should validate change password input', () => {
    const valid = changePasswordSchema.safeParse({
      currentPassword: 'OldPassword123!',
      newPassword: 'NewStrongPassword456!',
    });
    assert.equal(valid.success, true);

    const weakNew = changePasswordSchema.safeParse({
      currentPassword: 'OldPassword123!',
      newPassword: 'weak',
    });
    assert.equal(weakNew.success, false);
  });

  it('should validate organization creation input', () => {
    const valid = createOrganizationSchema.safeParse({
      name: 'Acme Enterprise',
      slug: 'acme-enterprise',
      currency: 'USD',
      timezone: 'America/New_York',
    });
    assert.equal(valid.success, true);

    const invalidSlug = createOrganizationSchema.safeParse({
      name: 'Acme Enterprise',
      slug: 'Invalid Slug With Spaces!',
    });
    assert.equal(invalidSlug.success, false);
  });
});
