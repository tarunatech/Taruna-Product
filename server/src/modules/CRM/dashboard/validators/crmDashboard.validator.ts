import { z } from 'zod';

export const CRM_DASHBOARD_PERIODS = ['all', 'month', '30d', 'quarter'] as const;

export const crmDashboardQuerySchema = z.object({
  period: z.enum(CRM_DASHBOARD_PERIODS).default('all'),
});

export type CrmDashboardQueryDto = z.infer<typeof crmDashboardQuerySchema>;
