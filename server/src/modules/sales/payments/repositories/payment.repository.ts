import { eq, sql, desc, or, ilike, and, gte, lte } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  payments,
  PaymentEntity,
  NewPaymentEntity,
  PaymentStatus,
} from '../../../../database/schema/payments';
import { invoices, InvoiceEntity, InvoiceStatus } from '../../../../database/schema/invoices';
import { customers, CustomerEntity } from '../../../../database/schema/customers';
import { PaymentQueryDto } from '../dto/payment.dto';

export interface PaymentWithRelationsRow {
  payment: PaymentEntity;
  invoice: InvoiceEntity | null;
  customer: CustomerEntity | null;
}

export interface PaymentDetailResult {
  payment: PaymentEntity;
  invoice: InvoiceEntity | null;
  customer: CustomerEntity | null;
}

export class PaymentRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: PaymentQueryDto
  ): Promise<{ items: PaymentWithRelationsRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(payments.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(payments.paymentNumber, `%${query.search}%`),
          ilike(payments.reference, `%${query.search}%`),
          ilike(invoices.invoiceNumber, `%${query.search}%`),
          ilike(customers.name, `%${query.search}%`),
          ilike(customers.customerCode, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(payments.status, query.status));
    }

    if (query.paymentMethod) {
      conditions.push(eq(payments.paymentMethod, query.paymentMethod));
    }

    if (query.invoiceId) {
      conditions.push(eq(payments.invoiceId, query.invoiceId));
    }

    if (query.customerId) {
      conditions.push(eq(payments.customerId, query.customerId));
    }

    if (query.dateFrom) {
      conditions.push(gte(payments.paymentDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(payments.paymentDate, new Date(query.dateTo)));
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({
        payment: payments,
        invoice: invoices,
        customer: customers,
      })
      .from(payments)
      .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
      .leftJoin(customers, eq(payments.customerId, customers.id))
      .where(whereClause)
      .orderBy(desc(payments.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${payments.id})` })
      .from(payments)
      .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
      .leftJoin(customers, eq(payments.customerId, customers.id))
      .where(whereClause);

    return {
      items: rows,
      total: Number(countResult?.count || 0),
    };
  }

  // ─── Find By ID with Relations ──────────────────────────────────────────────
  async findById(
    organizationId: string,
    id: string
  ): Promise<PaymentDetailResult | undefined> {
    const [row] = await db
      .select({
        payment: payments,
        invoice: invoices,
        customer: customers,
      })
      .from(payments)
      .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
      .leftJoin(customers, eq(payments.customerId, customers.id))
      .where(and(eq(payments.organizationId, organizationId), eq(payments.id, id)))
      .limit(1);

    if (!row) return undefined;

    return row;
  }

  // ─── Find All Payments By Invoice ID ────────────────────────────────────────
  async findByInvoiceId(
    organizationId: string,
    invoiceId: string
  ): Promise<PaymentWithRelationsRow[]> {
    return await db
      .select({
        payment: payments,
        invoice: invoices,
        customer: customers,
      })
      .from(payments)
      .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
      .leftJoin(customers, eq(payments.customerId, customers.id))
      .where(
        and(
          eq(payments.organizationId, organizationId),
          eq(payments.invoiceId, invoiceId)
        )
      )
      .orderBy(desc(payments.paymentDate));
  }

  // ─── Find By Payment Number ─────────────────────────────────────────────────
  async findByNumber(
    organizationId: string,
    paymentNumber: string
  ): Promise<PaymentEntity | undefined> {
    const [item] = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.organizationId, organizationId),
          eq(payments.paymentNumber, paymentNumber)
        )
      )
      .limit(1);
    return item;
  }

  // ─── Generate Sequential Payment Number (PAY-YYYYMM-XXXX) ───────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `PAY-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(payments)
      .where(
        and(
          eq(payments.organizationId, organizationId),
          ilike(payments.paymentNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Insert Payment + Cascade to Invoice) ─────────────
  async create(
    organizationId: string,
    paymentData: NewPaymentEntity
  ): Promise<PaymentDetailResult> {
    return await db.transaction(async (tx) => {
      // 1. Insert payment record
      const [createdPayment] = await tx
        .insert(payments)
        .values(paymentData)
        .returning();

      // 2. If status is COMPLETED, update the parent invoice's amount_paid, amount_due, and status
      if (createdPayment.status === 'COMPLETED') {
        const [parentInvoice] = await tx
          .select()
          .from(invoices)
          .where(
            and(
              eq(invoices.organizationId, organizationId),
              eq(invoices.id, createdPayment.invoiceId)
            )
          )
          .limit(1);

        if (parentInvoice) {
          const newAmountPaid = Number(parentInvoice.amountPaid) + Number(createdPayment.amount);
          const newAmountDue = Math.max(0, Number(parentInvoice.totalAmount) - newAmountPaid);
          const newInvoiceStatus: InvoiceStatus =
            newAmountDue <= 0 ? 'PAID' : parentInvoice.status === 'DRAFT' ? 'SENT' : parentInvoice.status;

          await tx
            .update(invoices)
            .set({
              amountPaid: Number(newAmountPaid.toFixed(2)),
              amountDue: Number(newAmountDue.toFixed(2)),
              status: newInvoiceStatus,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(invoices.organizationId, organizationId),
                eq(invoices.id, createdPayment.invoiceId)
              )
            );
        }
      }

      // 3. Fetch relations
      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(
          and(
            eq(invoices.organizationId, organizationId),
            eq(invoices.id, createdPayment.invoiceId)
          )
        )
        .limit(1);

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, createdPayment.customerId)
          )
        )
        .limit(1);

      return {
        payment: createdPayment,
        invoice: invoice || null,
        customer: customer || null,
      };
    });
  }

  // ─── Transactional Status Update (Void / Refund & Reversal of Invoice) ─────
  async updateStatus(
    organizationId: string,
    id: string,
    newStatus: PaymentStatus,
    notes?: string | null
  ): Promise<PaymentDetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [existingPayment] = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.organizationId, organizationId), eq(payments.id, id)))
        .limit(1);

      if (!existingPayment) return undefined;

      const previousStatus = existingPayment.status;

      // 1. Update the payment status
      const updatedNotes = notes
        ? existingPayment.notes
          ? `${existingPayment.notes}\n[${newStatus}]: ${notes}`
          : `[${newStatus}]: ${notes}`
        : existingPayment.notes;

      const [updatedPayment] = await tx
        .update(payments)
        .set({
          status: newStatus,
          notes: updatedNotes,
          updatedAt: new Date(),
        })
        .where(and(eq(payments.organizationId, organizationId), eq(payments.id, id)))
        .returning();

      // 2. If transitioning from COMPLETED to REFUNDED/VOIDED, reverse the invoice balance
      if (
        previousStatus === 'COMPLETED' &&
        (newStatus === 'REFUNDED' || newStatus === 'VOIDED')
      ) {
        const [parentInvoice] = await tx
          .select()
          .from(invoices)
          .where(
            and(
              eq(invoices.organizationId, organizationId),
              eq(invoices.id, existingPayment.invoiceId)
            )
          )
          .limit(1);

        if (parentInvoice) {
          const newAmountPaid = Math.max(
            0,
            Number(parentInvoice.amountPaid) - Number(existingPayment.amount)
          );
          const newAmountDue = Math.max(
            0,
            Number(parentInvoice.totalAmount) - newAmountPaid
          );

          // If it was marked PAID, restore status to SENT (or OVERDUE if past due)
          let restoredStatus: InvoiceStatus = parentInvoice.status;
          if (parentInvoice.status === 'PAID' && newAmountDue > 0) {
            const isPastDue = parentInvoice.dueDate && new Date(parentInvoice.dueDate) < new Date();
            restoredStatus = isPastDue ? 'OVERDUE' : 'SENT';
          }

          await tx
            .update(invoices)
            .set({
              amountPaid: Number(newAmountPaid.toFixed(2)),
              amountDue: Number(newAmountDue.toFixed(2)),
              status: restoredStatus,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(invoices.organizationId, organizationId),
                eq(invoices.id, existingPayment.invoiceId)
              )
            );
        }
      }

      // 3. Fetch updated relations
      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(
          and(
            eq(invoices.organizationId, organizationId),
            eq(invoices.id, updatedPayment.invoiceId)
          )
        )
        .limit(1);

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, updatedPayment.customerId)
          )
        )
        .limit(1);

      return {
        payment: updatedPayment,
        invoice: invoice || null,
        customer: customer || null,
      };
    });
  }

  // ─── Delete (Only for FAILED or VOIDED payments) ────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(payments)
      .where(and(eq(payments.organizationId, organizationId), eq(payments.id, id)))
      .returning();
    return result.length > 0;
  }
}
