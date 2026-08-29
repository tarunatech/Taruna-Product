import {
  SupplierBillEntity,
  SupplierBillItemEntity,
  SupplierEntity,
  PurchaseOrderEntity,
} from '../../../../database/schema';
import {
  SupplierBillResponseDto,
  SupplierBillListResponseDto,
  SupplierBillItemResponseDto,
} from '../dto/supplierBill.dto';

export interface BillDetailResult {
  supplierBill: SupplierBillEntity;
  supplier: SupplierEntity | null;
  purchaseOrder: PurchaseOrderEntity | null;
  items: SupplierBillItemEntity[];
}

export interface BillWithRelationsRow {
  supplierBill: SupplierBillEntity;
  supplier: SupplierEntity | null;
  purchaseOrder: PurchaseOrderEntity | null;
  itemCount: number;
}

export class SupplierBillMapper {
  static toItemResponseDto(item: SupplierBillItemEntity): SupplierBillItemResponseDto {
    return {
      id:             item.id,
      supplierBillId: item.supplierBillId,
      itemDescription: item.itemDescription,
      quantity:       Number(item.quantity),
      unitPrice:      Number(item.unitPrice),
      taxRate:        Number(item.taxRate),
      discount:       Number(item.discount),
      lineTotal:      Number(item.lineTotal),
      orderIndex:     item.orderIndex,
      createdAt:      item.createdAt,
    };
  }

  static toResponseDto(result: BillDetailResult): SupplierBillResponseDto {
    const { supplierBill: bill, supplier, purchaseOrder, items } = result;
    return {
      id:                  bill.id,
      organizationId:      bill.organizationId,
      billNumber:          bill.billNumber,
      supplierId:          bill.supplierId,
      supplier: supplier
        ? { id: supplier.id, name: supplier.name, supplierCode: supplier.supplierCode, email: supplier.email }
        : null,
      purchaseOrderId:     bill.purchaseOrderId ?? null,
      purchaseOrderNumber: purchaseOrder?.orderNumber ?? null,
      status:              bill.status,
      billDate:            bill.billDate,
      dueDate:             bill.dueDate ?? null,
      subtotal:            Number(bill.subtotal),
      taxAmount:           Number(bill.taxAmount),
      discountAmount:      Number(bill.discountAmount),
      totalAmount:         Number(bill.totalAmount),
      amountPaid:          Number(bill.amountPaid),
      amountDue:           Number(bill.amountDue),
      currency:            bill.currency,
      paymentMethod:       bill.paymentMethod ?? null,
      paymentReference:    bill.paymentReference ?? null,
      notes:               bill.notes ?? null,
      createdById:         bill.createdById ?? null,
      items:               items.map((i) => this.toItemResponseDto(i)),
      createdAt:           bill.createdAt,
      updatedAt:           bill.updatedAt,
    };
  }

  static toListResponseDto(row: BillWithRelationsRow): SupplierBillListResponseDto {
    const { supplierBill: bill, supplier, purchaseOrder, itemCount } = row;
    return {
      id:                  bill.id,
      organizationId:      bill.organizationId,
      billNumber:          bill.billNumber,
      supplierId:          bill.supplierId,
      supplierName:        supplier?.name ?? null,
      purchaseOrderId:     bill.purchaseOrderId ?? null,
      purchaseOrderNumber: purchaseOrder?.orderNumber ?? null,
      status:              bill.status,
      billDate:            bill.billDate,
      dueDate:             bill.dueDate ?? null,
      totalAmount:         Number(bill.totalAmount),
      amountPaid:          Number(bill.amountPaid),
      amountDue:           Number(bill.amountDue),
      currency:            bill.currency,
      itemCount,
      createdAt:           bill.createdAt,
      updatedAt:           bill.updatedAt,
    };
  }

  static toListResponseDtoList(rows: BillWithRelationsRow[]): SupplierBillListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
