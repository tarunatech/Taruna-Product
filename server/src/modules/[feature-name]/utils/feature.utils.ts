// Feature-specific helper utilities
export const sanitizeFeatureTitle = (title: string): string => {
  return title.trim().replace(/\s+/g, ' ');
};
