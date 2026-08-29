export interface CreateContactDto {
  customerId: string;
  name: string;
  email?: string;
  phone?: string;
  roleTitle?: string;
  department?: string;
  isPrimary?: boolean;
  notes?: string;
}

export interface UpdateContactDto {
  name?: string;
  email?: string;
  phone?: string;
  roleTitle?: string;
  department?: string;
  isPrimary?: boolean;
  notes?: string;
}

export interface ContactResponseDto {
  id: string;
  organizationId: string;
  customerId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  roleTitle?: string | null;
  department?: string | null;
  isPrimary: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}
