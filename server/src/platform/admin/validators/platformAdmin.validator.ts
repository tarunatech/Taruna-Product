import { z } from 'zod';
import {
  globalAuditTargetTypeEnum,
  isValidProductModulePair,
  organizationStatusEnum,
  supportedCurrencyAllowlist,
} from '../../../database/schema';
import { MAX_SUBSCRIPTION_TRIAL_DAYS } from '../../../config/subscriptionConfig';

const MAX_POSTGRES_INT32 = 2147483647;

const reasonSchema = z
  .string({ required_error: 'Reason is required' })
  .trim()
  .min(1, 'Reason cannot be blank')
  .max(500, 'Reason cannot exceed 500 characters');

const safeNonNegPriceSchema = z
  .number({
    required_error: 'Price is required',
    invalid_type_error: 'Price must be a valid integer number of cents',
  })
  .finite('Price must be finite')
  .int('Price must be a whole integer in cents')
  .min(0, 'Price cannot be negative')
  .max(MAX_POSTGRES_INT32, 'Price exceeds maximum supported integer amount');

const trialDaysSchema = z
  .number({
    invalid_type_error: 'trialDays must be an integer',
  })
  .finite('trialDays must be finite')
  .int('trialDays must be a whole integer')
  .min(0, 'trialDays cannot be negative')
  .max(
    MAX_SUBSCRIPTION_TRIAL_DAYS,
    `trialDays cannot exceed ${MAX_SUBSCRIPTION_TRIAL_DAYS} days`
  );

const currencyAllowlistSet = new Set<string>(supportedCurrencyAllowlist);

const planCurrencySchema = z
  .string({ required_error: 'Currency is required' })
  .trim()
  .min(1, 'Currency is required')
  .max(10, 'Invalid currency code')
  .transform((val) => val.toUpperCase())
  .refine(
    (val) => currencyAllowlistSet.has(val),
    `Unsupported currency. Database allowlist: ${supportedCurrencyAllowlist.join(', ')}`
  );

const entitlementPairInputSchema = z
  .object({
    productKey: z.string().trim().min(1, 'productKey is required'),
    moduleKey: z.string().trim().min(1, 'moduleKey is required'),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (!isValidProductModulePair(val.productKey, val.moduleKey)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unsupported product/module entitlement pair "${val.productKey}:${val.moduleKey}"`,
      });
    }
  });

const defaultEntitlementsSchema = z
  .array(entitlementPairInputSchema, {
    required_error: 'defaultEntitlements is required',
  })
  .min(1, 'defaultEntitlements must contain at least one canonical entitlement pair')
  .superRefine((pairs, ctx) => {
    const seen = new Set<string>();
    for (const pair of pairs) {
      const key = `${pair.productKey}:${pair.moduleKey}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate entitlement pair "${key}" is not allowed`,
        });
      }
      seen.add(key);
    }
  });

const limitsSchema = z
  .record(
    z.string().trim().min(1, 'Limit key cannot be blank').max(64),
    z.union([
      z.number().finite().min(0, 'Limit numeric values must be non-negative'),
      z.boolean(),
      z.string().max(120),
      z.null(),
    ])
  )
  .refine((obj) => Object.keys(obj).length <= 50, {
    message: 'limits cannot exceed 50 entries',
  });

const descriptionSchema = z
  .string()
  .trim()
  .max(1000, 'Description cannot exceed 1000 characters')
  .nullable();

const emptyStringToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

export const organizationIdParamSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID format'),
});

export const organizationStatusIdParamSchema = z.object({
  id: z.string().uuid('Invalid organization ID format'),
});

export const updateOrganizationStatusSchema = z.object({
  status: z.enum(organizationStatusEnum),
  reason: reasonSchema,
});

export const listGlobalAuditPreviewQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(6),
});

export const listGlobalAuditLogsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    targetType: z.enum(globalAuditTargetTypeEnum).optional(),
    targetOrganizationId: z.string().uuid('Invalid targetOrganizationId format').optional(),
    actorUserId: z.string().uuid('Invalid actorUserId format').optional(),
    action: z.string().trim().min(1).max(120).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine((data) => !data.from || !data.to || data.from <= data.to, {
    message: '"from" date must be earlier than or equal to "to" date',
    path: ['from'],
  });

export const planIdParamSchema = z.object({
  planId: z.string().uuid('Invalid plan ID format'),
});

export const listPlansQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  isActive: z.preprocess(emptyStringToUndefined, z.enum(['true', 'false']).optional()),
  isPublic: z.preprocess(emptyStringToUndefined, z.enum(['true', 'false']).optional()),
  search: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).max(100).optional()),
});

export const createPlanSchema = z
  .object({
    code: z
      .string({ required_error: 'Plan code is required' })
      .trim()
      .transform((val) => val.toUpperCase())
      .refine(
        (val) => /^[A-Z][A-Z0-9_]{1,49}$/.test(val),
        'Plan code must match ^[A-Z][A-Z0-9_]{1,49}$'
      ),
    name: z
      .string({ required_error: 'Plan name is required' })
      .trim()
      .min(2, 'Plan name must be at least 2 characters')
      .max(120, 'Plan name cannot exceed 120 characters'),
    description: descriptionSchema.optional(),
    currency: planCurrencySchema,
    priceMonthlyCents: safeNonNegPriceSchema,
    priceYearlyCents: safeNonNegPriceSchema,
    trialDays: trialDaysSchema.optional(),
    defaultEntitlements: defaultEntitlementsSchema,
    limits: limitsSchema.optional(),
    isActive: z.boolean().optional(),
    isPublic: z.boolean().optional(),
    reason: reasonSchema,
  })
  .strict();

export const updatePlanSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Plan name must be at least 2 characters')
      .max(120, 'Plan name cannot exceed 120 characters')
      .optional(),
    description: descriptionSchema.optional(),
    currency: planCurrencySchema.optional(),
    priceMonthlyCents: safeNonNegPriceSchema.optional(),
    priceYearlyCents: safeNonNegPriceSchema.optional(),
    trialDays: trialDaysSchema.optional(),
    defaultEntitlements: defaultEntitlementsSchema.optional(),
    limits: limitsSchema.optional(),
    isPublic: z.boolean().optional(),
    reason: reasonSchema,
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.currency !== undefined ||
      data.priceMonthlyCents !== undefined ||
      data.priceYearlyCents !== undefined ||
      data.trialDays !== undefined ||
      data.defaultEntitlements !== undefined ||
      data.limits !== undefined ||
      data.isPublic !== undefined,
    {
      message: 'At least one permitted plan update field must be provided',
    }
  );

export const planLifecycleActionSchema = z
  .object({
    reason: reasonSchema,
  })
  .strict();

const isoDateInputSchema = z.preprocess((val) => {
  if (val === undefined) return undefined;
  if (val instanceof Date) return val;
  if (typeof val !== 'string' || val.trim() === '') return new Date(NaN);
  return new Date(val);
}, z.date({ invalid_type_error: 'Invalid ISO date timestamp' }));

export const listOrgSubscriptionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const assignPlanSchema = z
  .object({
    planId: z.string({ required_error: 'planId is required' }).uuid('Invalid planId UUID'),
    billingCycle: z.enum(['MONTHLY', 'YEARLY', 'TRIAL'], {
      required_error: 'billingCycle is required',
      invalid_type_error: 'billingCycle must be MONTHLY, YEARLY, or TRIAL',
    }),
    startAt: isoDateInputSchema.optional(),
    periodEnd: isoDateInputSchema.optional(),
    trialDays: z
      .number({ invalid_type_error: 'trialDays must be an integer' })
      .finite()
      .int('trialDays must be a whole integer')
      .min(1, 'trialDays must be at least 1 when assigning TRIAL')
      .max(MAX_SUBSCRIPTION_TRIAL_DAYS)
      .optional(),
    reason: reasonSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.billingCycle === 'TRIAL') {
      if (data.periodEnd !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['periodEnd'],
          message: 'periodEnd cannot be specified for TRIAL assignments',
        });
      }
    } else {
      if (data.trialDays !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['trialDays'],
          message: 'trialDays is only applicable to TRIAL billingCycle',
        });
      }
      if (data.startAt && data.periodEnd && data.periodEnd <= data.startAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['periodEnd'],
          message: 'periodEnd must be strictly later than startAt',
        });
      }
    }
  });

export const renewSubscriptionSchema = z
  .object({
    planId: z.string().uuid('Invalid planId UUID').optional(),
    billingCycle: z.enum(['MONTHLY', 'YEARLY'], {
      required_error: 'billingCycle is required',
      invalid_type_error: 'billingCycle must be MONTHLY or YEARLY',
    }),
    startAt: isoDateInputSchema.optional(),
    periodEnd: isoDateInputSchema.optional(),
    reason: reasonSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startAt && data.periodEnd && data.periodEnd <= data.startAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['periodEnd'],
        message: 'periodEnd must be strictly later than startAt',
      });
    }
  });

export const subscriptionReasonActionSchema = z
  .object({
    reason: reasonSchema,
  })
  .strict();

export const updateEntitlementSchema = z
  .object({
    productKey: z
      .string({ required_error: 'productKey is required' })
      .trim()
      .min(1, 'productKey is required'),
    moduleKey: z
      .string({ required_error: 'moduleKey is required' })
      .trim()
      .min(1, 'moduleKey is required'),
    isEnabled: z.boolean({
      required_error: 'isEnabled is required',
      invalid_type_error: 'isEnabled must be a boolean',
    }),
    reason: reasonSchema,
  })
  .strict()
  .superRefine((val, ctx) => {
    if (!isValidProductModulePair(val.productKey, val.moduleKey)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['moduleKey'],
        message: `Unsupported product/module entitlement pair "${val.productKey}:${val.moduleKey}"`,
      });
    }
  });

export const resetEntitlementSchema = z
  .object({
    productKey: z
      .string({ required_error: 'productKey is required' })
      .trim()
      .min(1, 'productKey is required'),
    moduleKey: z
      .string({ required_error: 'moduleKey is required' })
      .trim()
      .min(1, 'moduleKey is required'),
    reason: reasonSchema,
  })
  .strict()
  .superRefine((val, ctx) => {
    if (!isValidProductModulePair(val.productKey, val.moduleKey)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['moduleKey'],
        message: `Unsupported product/module entitlement pair "${val.productKey}:${val.moduleKey}"`,
      });
    }
  });
