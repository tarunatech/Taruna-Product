import { CreateOrganizationInput, UpdateOrganizationInput } from '../validators/organization.validator';

export type CreateOrganizationDto = CreateOrganizationInput;
export type UpdateOrganizationDto = UpdateOrganizationInput;

export interface OrganizationResponseDto {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  status: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface UserOrganizationDto extends OrganizationResponseDto {
  membershipStatus: string;
  joinedAt: Date | string;
}

export interface SuspendedOwnerOrganizationDto {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export type DiscoverableUserOrganizationDto =
  | UserOrganizationDto
  | SuspendedOwnerOrganizationDto;
