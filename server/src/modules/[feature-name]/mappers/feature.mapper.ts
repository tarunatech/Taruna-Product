import { FeatureEntity } from '../../../database/schema/features';
import { FeatureResponseDto } from '../dto/feature.dto';

export class FeatureMapper {
  static toResponseDto(entity: FeatureEntity): FeatureResponseDto {
    return {
      id: entity.id,
      title: entity.title,
      description: entity.description,
      status: entity.status,
      createdById: entity.createdById,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: FeatureEntity[]): FeatureResponseDto[] {
    return entities.map((entity) => this.toResponseDto(entity));
  }
}
