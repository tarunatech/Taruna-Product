import {
  PurchaseRequestEntity,
  PurchaseRequestItemEntity,
  SupplierEntity,
} from '../../../../database/schema';
import {
  PurchaseRequestResponseDto,
  PurchaseRequestListResponseDto,
  PurchaseRequestItemResponseDto,
} from '../dto/purchaseRequest.dto';

export interface PRDetailResult {
  purchaseRequest: PurchaseRequestEntity;
  supplier: SupplierEntity | null;
  items: PurchaseRequestItemEntity[];
}

export interface PRWithRelationsRow {
  purchaseRequest: PurchaseRequestEntity;
  supplier: SupplierEntity | null;
  itemCount: number;
}

export class PurchaseRequestMapper {
  static toItemResponseDto(item: PurchaseRequestItemEntity): PurchaseRequestItemResponseDto {
    return {
      id:                 item.id,
      purchaseRequestId: item.purchaseRequestId,
      itemDescription:   item.itemDescription,
      quantity:          Number(item.quantity),
      unitPrice:         Number(item.unitPrice),
      taxRate:           Number(item.taxRate),
      discount:          Number(item.discount),
      lineTotal:         Number(item.lineTotal),
      orderIndex:        item.orderIndex,
      createdAt:         item.createdAt,
    };
  }

  static toResponseDto(result: PRDetailResult): PurchaseRequestResponseDto {
    const { purchaseRequest: pr, supplier, items } = result;
    return {
      id:             pr.id,
      organizationId: pr.organizationId,
      requestNumber:  pr.requestNumber,
      supplierId:     pr.supplierId ?? null,
      supplier: supplier
        ? { id: supplier.id, name: supplier.name, supplierCode: supplier.supplierCode, email: supplier.email }
        : null,
      status:         pr.status,
      requestDate:    pr.requestDate,
      requiredBy:     pr.requiredBy ?? null,
      subtotal:       Number(pr.subtotal),
      taxAmount:      Number(pr.taxAmount),
      discountAmount: Number(pr.discountAmount),
      totalAmount:    Number(pr.totalAmount),
      currency:       pr.currency,
      notes:          pr.notes ?? null,
      createdById:    pr.createdById ?? null,
      approvedById:   pr.approvedById ?? null,
      items:          items.map((i) => this.toItemResponseDto(i)),
      createdAt:      pr.createdAt,
      updatedAt:      pr.updatedAt,
    };
  }

  static toListResponseDto(row: PRWithRelationsRow): PurchaseRequestListResponseDto {
    const { purchaseRequest: pr, supplier, itemCount } = row;
    return {
      id:             pr.id,
      organizationId: pr.organizationId,
      requestNumber:  pr.requestNumber,
      supplierId:     pr.supplierId ?? null,
      supplierName:   supplier?.name ?? null,
      status:         pr.status,
      requestDate:    pr.requestDate,
      requiredBy:     pr.requiredBy ?? null,
      totalAmount:    Number(pr.totalAmount),
      currency:       pr.currency,
      itemCount,
      createdAt:      pr.createdAt,
      updatedAt:      pr.updatedAt,
    };
  }

  static toListResponseDtoList(rows: PRWithRelationsRow[]): PurchaseRequestListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
