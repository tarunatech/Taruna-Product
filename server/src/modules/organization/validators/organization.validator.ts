import { z } from 'zod';
import {
  EntitlementPair,
  isValidProductModulePair,
  moduleKeyEnum,
  productKeyEnum,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../../../database/schema/subscription/subscriptionPlans';

const selectedModuleItemSchema = z.union([
  z.enum(moduleKeyEnum),
  z
    .object({
      productKey: z.enum(productKeyEnum),
      moduleKey: z.enum(moduleKeyEnum),
    })
    .refine((pair) => isValidProductModulePair(pair.productKey, pair.moduleKey), {
      message: 'Invalid productKey and moduleKey combination',
    }),
]);

function normalizeSelectedModules(
  items: Array<z.infer<typeof selectedModuleItemSchema>>
): EntitlementPair[] {
  const selectedKeys = new Set<string>();
  for (const item of items) {
    if (typeof item === 'string') {
      const matched = SUPPORTED_ENTITLEMENT_CATALOG.find((pair) => pair.moduleKey === item);
      if (matched) {
        selectedKeys.add(`${matched.productKey}:${matched.moduleKey}`);
      }
    } else {
      selectedKeys.add(`${item.productKey}:${item.moduleKey}`);
    }
  }

  return SUPPORTED_ENTITLEMENT_CATALOG.filter((pair) =>
    selectedKeys.has(`${pair.productKey}:${pair.moduleKey}`)
  ).map((pair) => ({
    productKey: pair.productKey,
    moduleKey: pair.moduleKey,
  }));
}

export const createOrganizationSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(100).trim(),
  slug: z
    .string()
    .min(2, 'Slug must be at least 2 characters')
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must consist of lowercase alphanumeric characters and hyphens')
    .optional(),
  currency: z.string().length(3, 'Currency must be a 3-letter ISO code').default('USD').optional(),
  timezone: z.string().min(2).max(50).default('UTC').optional(),
  selectedModules: z
    .array(selectedModuleItemSchema)
    .min(1, 'At least one module must be selected')
    .max(SUPPORTED_ENTITLEMENT_CATALOG.length)
    .transform(normalizeSelectedModules)
    .optional(),
});

export const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  currency: z.string().length(3).optional(),
  timezone: z.string().min(2).max(50).optional(),
});

export const tenantSubscriptionHistoryQuerySchema = z.object({
  page: z.coerce
    .number({ invalid_type_error: 'page must be a valid integer' })
    .finite('page must be a valid integer')
    .int('page must be an integer')
    .min(1, 'page must be at least 1')
    .default(1),
  limit: z.coerce
    .number({ invalid_type_error: 'limit must be a valid integer' })
    .finite('limit must be a valid integer')
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(50, 'limit cannot exceed 50')
    .default(10),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type TenantSubscriptionHistoryQuery = z.infer<typeof tenantSubscriptionHistoryQuerySchema>;
