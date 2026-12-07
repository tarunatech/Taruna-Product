export const MIN_REASON_LENGTH = 1;
export const MAX_REASON_LENGTH = 500;

export interface ReasonValidationResult {
  valid: boolean;
  trimmed: string;
  error?: string;
}

export function validateReasonInput(
  rawReason: string,
  maxLength: number = MAX_REASON_LENGTH
): ReasonValidationResult {
  const trimmed = rawReason.trim();
  if (trimmed.length < MIN_REASON_LENGTH) {
    return {
      valid: false,
      trimmed,
      error: 'A non-empty reason is required.',
    };
  }

  if (trimmed.length > maxLength) {
    return {
      valid: false,
      trimmed,
      error: `Reason cannot exceed ${maxLength} characters.`,
    };
  }

  return {
    valid: true,
    trimmed,
  };
}
