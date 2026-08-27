import { CategoryEntity } from '../../../../database/schema';
import { CategoryResponseDto } from '../dto/category.dto';
import { CategoryTreeItem } from '../types/category.types';

export class CategoryMapper {
  static toResponseDto(entity: CategoryEntity): CategoryResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      name: entity.name,
      code: entity.code,
      description: entity.description ?? null,
      parentId: entity.parentId ?? null,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: CategoryEntity[]): CategoryResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }

  static toTreeDto(treeItem: CategoryTreeItem): CategoryResponseDto {
    return {
      ...this.toResponseDto(treeItem),
      children: treeItem.children ? treeItem.children.map((c) => this.toTreeDto(c)) : [],
    };
  }

  static toTreeDtoList(treeItems: CategoryTreeItem[]): CategoryResponseDto[] {
    return treeItems.map((item) => this.toTreeDto(item));
  }
}
