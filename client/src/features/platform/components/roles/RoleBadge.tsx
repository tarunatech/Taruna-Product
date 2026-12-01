import React from 'react';
import { Badge } from '@/components/ui/Badge';

export const RoleBadge: React.FC<{ isSystem: boolean }> = ({ isSystem }) => {
  return isSystem ? (
    <Badge variant="primary">System Role</Badge>
  ) : (
    <Badge variant="neutral">Custom</Badge>
  );
};
