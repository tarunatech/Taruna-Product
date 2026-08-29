import {
  PurchaseOrderEntity,
  PurchaseOrderItemEntity,
  SupplierEntity,
  PurchaseRequestEntity,
} from '../../../../database/schema';
import {
  PurchaseOrderResponseDto,
  PurchaseOrderListResponseDto,
  PurchaseOrderItemResponseDto,
} from '../dto/purchaseOrder.dto';

export interface PODetailResult {
  purchaseOrder: PurchaseOrderEntity;
  supplier: SupplierEntity | null;
  purchaseRequest: PurchaseRequestEntity | null;
  items: PurchaseOrderItemEntity[];
}

export interface POWithRelationsRow {
  purchaseOrder: PurchaseOrderEntity;
  supplier: SupplierEntity | null;
  purchaseRequest: PurchaseRequestEntity | null;
  itemCount: number;
}

export class PurchaseOrderMapper {
  static toItemResponseDto(item: PurchaseOrderItemEntity): PurchaseOrderItemResponseDto {
    return {
      id:              item.id,
      purchaseOrderId: item.purchaseOrderId,
      itemDescription: item.itemDescription,
      quantity:        Number(item.quantity),
      unitPrice:       Number(item.unitPrice),
      taxRate:         Number(item.taxRate),
      discount:        Number(item.discount),
      lineTotal:       Number(item.lineTotal),
      orderIndex:      item.orderIndex,
      createdAt:       item.createdAt,
    };
  }

  static toResponseDto(result: PODetailResult): PurchaseOrderResponseDto {
    const { purchaseOrder: po, supplier, purchaseRequest, items } = result;
    return {
      id:                    po.id,
      organizationId:        po.organizationId,
      orderNumber:           po.orderNumber,
      supplierId:            po.supplierId,
      supplier: supplier
        ? { id: supplier.id, name: supplier.name, supplierCode: supplier.supplierCode, email: supplier.email }
        : null,
      purchaseRequestId:     po.purchaseRequestId ?? null,
      purchaseRequestNumber: purchaseRequest?.requestNumber ?? null,
      status:                po.status,
      orderDate:             po.orderDate,
      expectedDelivery:      po.expectedDelivery ?? null,
      deliveryAddress:       po.deliveryAddress ?? null,
      subtotal:              Number(po.subtotal),
      taxAmount:             Number(po.taxAmount),
      discountAmount:        Number(po.discountAmount),
      totalAmount:           Number(po.totalAmount),
      currency:              po.currency,
      notes:                 po.notes ?? null,
      terms:                 po.terms ?? null,
      createdById:           po.createdById ?? null,
      items:                 items.map((i) => this.toItemResponseDto(i)),
      createdAt:             po.createdAt,
      updatedAt:             po.updatedAt,
    };
  }

  static toListResponseDto(row: POWithRelationsRow): PurchaseOrderListResponseDto {
    const { purchaseOrder: po, supplier, purchaseRequest, itemCount } = row;
    return {
      id:                    po.id,
      organizationId:        po.organizationId,
      orderNumber:           po.orderNumber,
      supplierId:            po.supplierId,
      supplierName:          supplier?.name ?? null,
      purchaseRequestId:     po.purchaseRequestId ?? null,
      purchaseRequestNumber: purchaseRequest?.requestNumber ?? null,
      status:                po.status,
      orderDate:             po.orderDate,
      expectedDelivery:      po.expectedDelivery ?? null,
      totalAmount:           Number(po.totalAmount),
      currency:              po.currency,
      itemCount,
      createdAt:             po.createdAt,
      updatedAt:             po.updatedAt,
    };
  }

  static toListResponseDtoList(rows: POWithRelationsRow[]): PurchaseOrderListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
