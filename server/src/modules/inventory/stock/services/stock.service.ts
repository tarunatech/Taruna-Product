import { StockRepository } from '../repositories/stock.repository';
import { ProductRepository } from '../../products/repositories/product.repository';
import { WarehouseRepository } from '../../warehouses/repositories/warehouse.repository';
import { StockQueryDto, StockResponseDto } from '../dto/stock.dto';
import { StockMapper } from '../mappers/stock.mapper';
import { NotFoundError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class StockService {
  constructor(
    private repo: StockRepository = new StockRepository(),
    private productRepo: ProductRepository = new ProductRepository(),
    private warehouseRepo: WarehouseRepository = new WarehouseRepository()
  ) {}

  async getAll(
    organizationId: string,
    query: StockQueryDto
  ): Promise<PaginatedResult<StockResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 20;

    return {
      items: StockMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getByProductId(organizationId: string, productId: string): Promise<StockResponseDto[]> {
    const product = await this.productRepo.findById(organizationId, productId);
    if (!product) {
      throw new NotFoundError(`Product with ID "${productId}" was not found`);
    }

    const items = await this.repo.findByProductId(organizationId, productId);
    return StockMapper.toResponseDtoList(items);
  }

  async getByWarehouseId(organizationId: string, warehouseId: string): Promise<StockResponseDto[]> {
    const warehouse = await this.warehouseRepo.findById(organizationId, warehouseId);
    if (!warehouse) {
      throw new NotFoundError(`Warehouse with ID "${warehouseId}" was not found`);
    }

    const items = await this.repo.findByWarehouseId(organizationId, warehouseId);
    return StockMapper.toResponseDtoList(items);
  }

  async getLowStock(organizationId: string): Promise<StockResponseDto[]> {
    const { items } = await this.repo.findAll(organizationId, { lowStockOnly: true, limit: 100, page: 1 });
    return StockMapper.toResponseDtoList(items);
  }
}
