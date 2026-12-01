import { CategoryEntity } from '../../../../database/schema';

export interface CategoryTreeItem extends CategoryEntity {
  children?: CategoryTreeItem[];
}
