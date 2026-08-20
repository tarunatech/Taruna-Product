export const ResponseMessages = {
  SUCCESS: 'Operation completed successfully',
  CREATED: 'Resource created successfully',
  UPDATED: 'Resource updated successfully',
  DELETED: 'Resource deleted successfully',
  NOT_FOUND: 'Requested resource not found',
  UNAUTHORIZED: 'Authentication required or invalid credentials',
  FORBIDDEN: 'Access denied: insufficient permissions',
  VALIDATION_ERROR: 'Validation failed on input data',
  INTERNAL_ERROR: 'An unexpected internal server error occurred',
} as const;
