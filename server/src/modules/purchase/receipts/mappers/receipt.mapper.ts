import {
  ReceiptEntity,
  ReceiptItemEntity,
  SupplierEntity,
  PurchaseOrderEntity,
} from '../../../../database/schema';
import {
  ReceiptResponseDto,
  ReceiptListResponseDto,
  ReceiptItemResponseDto,
} from '../dto/receipt.dto';

export interface ReceiptDetailResult {
  receipt: ReceiptEntity;
  supplier: SupplierEntity | null;
  purchaseOrder: PurchaseOrderEntity | null;
  items: ReceiptItemEntity[];
}

export interface ReceiptWithRelationsRow {
  receipt: ReceiptEntity;
  supplier: SupplierEntity | null;
  purchaseOrder: PurchaseOrderEntity | null;
  itemCount: number;
}

export class ReceiptMapper {
  static toItemResponseDto(item: ReceiptItemEntity): ReceiptItemResponseDto {
    return {
      id:               item.id,
      receiptId:        item.receiptId,
      itemDescription:  item.itemDescription,
      quantityOrdered:  Number(item.quantityOrdered),
      quantityReceived: Number(item.quantityReceived),
      unitPrice:        Number(item.unitPrice),
      lineTotal:        Number(item.lineTotal),
      orderIndex:       item.orderIndex,
      createdAt:        item.createdAt,
    };
  }

  static toResponseDto(result: ReceiptDetailResult): ReceiptResponseDto {
    const { receipt, supplier, purchaseOrder, items } = result;
    return {
      id:                  receipt.id,
      organizationId:      receipt.organizationId,
      receiptNumber:       receipt.receiptNumber,
      supplierId:          receipt.supplierId,
      supplier: supplier
        ? { id: supplier.id, name: supplier.name, supplierCode: supplier.supplierCode, email: supplier.email }
        : null,
      purchaseOrderId:     receipt.purchaseOrderId ?? null,
      purchaseOrderNumber: purchaseOrder?.orderNumber ?? null,
      status:              receipt.status,
      receiptDate:         receipt.receiptDate,
      totalAmount:         Number(receipt.totalAmount),
      currency:            receipt.currency,
      notes:               receipt.notes ?? null,
      createdById:         receipt.createdById ?? null,
      items:               items.map((i) => this.toItemResponseDto(i)),
      createdAt:           receipt.createdAt,
      updatedAt:           receipt.updatedAt,
    };
  }

  static toListResponseDto(row: ReceiptWithRelationsRow): ReceiptListResponseDto {
    const { receipt, supplier, purchaseOrder, itemCount } = row;
    return {
      id:                  receipt.id,
      organizationId:      receipt.organizationId,
      receiptNumber:       receipt.receiptNumber,
      supplierId:          receipt.supplierId,
      supplierName:        supplier?.name ?? null,
      purchaseOrderId:     receipt.purchaseOrderId ?? null,
      purchaseOrderNumber: purchaseOrder?.orderNumber ?? null,
      status:              receipt.status,
      receiptDate:         receipt.receiptDate,
      totalAmount:         Number(receipt.totalAmount),
      currency:            receipt.currency,
      itemCount,
      createdAt:           receipt.createdAt,
      updatedAt:           receipt.updatedAt,
    };
  }

  static toListResponseDtoList(rows: ReceiptWithRelationsRow[]): ReceiptListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
