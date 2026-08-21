import { Router } from 'express';
import './permissions/sales.permissions';
import { customerRoutes } from './customers/routes/customer.routes';
// TODO: uncomment as each sub-module is completed
// import { quotationRoutes }  from './quotations/routes/quotation.routes';
// import { salesOrderRoutes } from './orders/routes/salesOrder.routes';
// import { invoiceRoutes }    from './invoices/routes/invoice.routes';
// import { paymentRoutes }    from './payments/routes/payment.routes';

const salesRouter = Router();

salesRouter.use('/customers', customerRoutes);
// salesRouter.use('/quotations', quotationRoutes);
// salesRouter.use('/orders',     salesOrderRoutes);
// salesRouter.use('/invoices',   invoiceRoutes);
// salesRouter.use('/payments',   paymentRoutes);

export { salesRouter };
