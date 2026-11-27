import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { customersApi } from '../api/customersApi';
import {
  CreateCustomerInput,
  CustomerStatus,
  UpdateCustomerInput,
} from '../types/sales.types';

export const useCustomers = (params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: CustomerStatus;
  city?: string;
  country?: string;
}) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['sales', 'customers', orgId, params],
    queryFn: () => customersApi.getAll(params),
    enabled: !!orgId,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateCustomerInput) => customersApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'customers', orgId] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateCustomerInput) => customersApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'customers', orgId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => customersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'customers', orgId] });
    },
  });

  return {
    ...listQuery,
    createCustomer: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateCustomer: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteCustomer: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useCustomerDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['sales', 'customers', orgId, id],
    queryFn: () => customersApi.getById(id),
    enabled: !!orgId && !!id,
  });
};
