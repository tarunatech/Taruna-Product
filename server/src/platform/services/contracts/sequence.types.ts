/**
 * Platform Document Numbering & Sequence Engine Contracts
 */

export interface SequenceNextInput {
  organizationId: string;
  key: string;
  prefix?: string;
  startingNumber?: number;
  padding?: number;
}

export interface SequenceConfig {
  key: string;
  prefix: string;
  nextNumber: number;
  padding: number;
  updatedAt: Date | string;
}

export interface ISequenceService {
  /**
   * Generates the next sequential document number atomically for a tenant.
   * e.g. "SO-00001", "QT-00042", "INV-00100"
   */
  next(input: SequenceNextInput): Promise<string>;

  /**
   * Previews the next number without incrementing the counter.
   */
  preview(organizationId: string, key: string): Promise<string>;

  /**
   * Configures or resets sequence parameters for an organization.
   */
  configure(
    organizationId: string,
    key: string,
    config: { prefix?: string; nextNumber?: number; padding?: number }
  ): Promise<SequenceConfig>;

  /**
   * Retrieves current sequence configuration.
   */
  getConfig(organizationId: string, key: string): Promise<SequenceConfig | null>;
}
