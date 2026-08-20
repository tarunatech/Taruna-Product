import { FeatureItem } from '../types/featureTypes';

export interface FeatureState {
  selectedItem: FeatureItem | null;
  filters: {
    search: string;
    status: string;
  };
}

export const initialFeatureState: FeatureState = {
  selectedItem: null,
  filters: {
    search: '',
    status: 'ALL',
  },
};
