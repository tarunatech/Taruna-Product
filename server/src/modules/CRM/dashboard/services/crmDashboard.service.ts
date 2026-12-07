import {
  CRMDashboardQueryOptions,
  CRMDashboardRepository,
} from '../repositories/crmDashboard.repository';
import { CRMDashboardMetrics } from '../types/crmDashboard.types';

export class CRMDashboardService {
  constructor(private repository: CRMDashboardRepository = new CRMDashboardRepository()) {}

  async getMetrics(
    organizationId: string,
    options: CRMDashboardQueryOptions = {}
  ): Promise<CRMDashboardMetrics> {
    return this.repository.getMetrics(organizationId, options);
  }
}
