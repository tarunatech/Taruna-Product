export type FeatureStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'ARCHIVED';

export interface FeatureFilterOptions {
  status?: FeatureStatus;
  search?: string;
  page?: number;
  limit?: number;
}
