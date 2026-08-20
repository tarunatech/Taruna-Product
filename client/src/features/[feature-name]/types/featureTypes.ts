import { Status } from '@/types/common';

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  status: Status;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFeatureInput {
  title: string;
  description: string;
  status?: Status;
}

export interface UpdateFeatureInput extends Partial<CreateFeatureInput> {
  id: string;
}
