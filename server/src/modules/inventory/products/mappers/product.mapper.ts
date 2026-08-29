import { ProductEntity } from '../../../../database/schema';
import { ProductResponseDto } from '../dto/product.dto';
import { ProductWithDetails } from '../types/product.types';
import { CategoryMapper } from '../../categories/mappers/category.mapper';

export class ProductMapper {
  static toResponseDto(entity: ProductEntity | ProductWithDetails): ProductResponseDto {
    const withDetails = entity as ProductWithDetails;
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      sku: entity.sku,
      name: entity.name,
      description: entity.description ?? null,
      categoryId: entity.categoryId ?? null,
      category: withDetails.category ? CategoryMapper.toResponseDto(withDetails.category) : null,
      unitOfMeasure: entity.unitOfMeasure,
      costPrice: entity.costPrice,
      sellingPrice: entity.sellingPrice,
      currency: entity.currency,
      taxRate: entity.taxRate,
      reorderLevel: entity.reorderLevel,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      stockSummary: withDetails.stockSummary,
    };
  }

  static toResponseDtoList(entities: (ProductEntity | ProductWithDetails)[]): ProductResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }
}
