import { Router } from 'express';
import './permissions/sales.permissions';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { requireOrganization } from '../../common/middleware/organizationContext.middleware';
import {
  requireActiveSubscription,
  requireModule,
} from '../../common/middleware/subscription.middleware';
import { customerRoutes } from './customers/routes/customer.routes';
import { quotationRoutes } from './quotations/routes/quotation.routes';
import { salesOrderRoutes } from './orders/routes/salesOrder.routes';
import { invoiceRoutes } from './invoices/routes/invoice.routes';
import { paymentRoutes } from './payments/routes/payment.routes';
import { salesDashboardRoutes } from './dashboard/routes/salesDashboard.routes';

const salesRouter = Router();

salesRouter.use(
  requireAuth,
  requireOrganization,
  requireActiveSubscription(),
  requireModule('ERP', 'sales')
);

salesRouter.use('/dashboard', salesDashboardRoutes);
salesRouter.use('/customers', customerRoutes);
salesRouter.use('/quotations', quotationRoutes);
salesRouter.use('/orders', salesOrderRoutes);
salesRouter.use('/invoices', invoiceRoutes);
salesRouter.use('/payments', paymentRoutes);

export { salesRouter };
