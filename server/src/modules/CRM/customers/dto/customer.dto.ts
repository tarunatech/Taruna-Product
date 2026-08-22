import { CustomerStatus } from '../../../../database/schema/customers';

export interface CreateCRMCustomerDto {
  customerCode?: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  taxNumber?: string;
  status?: CustomerStatus;
}

export interface UpdateCRMCustomerDto {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  taxNumber?: string;
  status?: CustomerStatus;
}

export interface CRMCustomerResponseDto {
  id: string;
  organizationId: string;
  customerCode: string;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  taxNumber?: string | null;
  status: CustomerStatus;
  createdAt: string;
  updatedAt: string;
}
