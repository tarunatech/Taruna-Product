import { Router } from 'express';
import './permissions/purchase.permissions';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { requireOrganization } from '../../common/middleware/organizationContext.middleware';
import {
  requireActiveSubscription,
  requireModule,
} from '../../common/middleware/subscription.middleware';
import { supplierRoutes } from './suppliers/routes/supplier.routes';
import { purchaseRequestRoutes } from './purchaseRequests/routes/purchaseRequest.routes';
import { purchaseOrderRoutes } from './purchaseOrders/routes/purchaseOrder.routes';
import { receiptRoutes } from './receipts/routes/receipt.routes';
import { supplierBillRoutes } from './supplierBills/routes/supplierBill.routes';
import { purchaseDashboardRoutes } from './dashboard/routes/purchaseDashboard.routes';

const purchaseRouter = Router();

purchaseRouter.use(
  requireAuth,
  requireOrganization,
  requireActiveSubscription(),
  requireModule('ERP', 'purchase')
);

purchaseRouter.use('/dashboard', purchaseDashboardRoutes);
purchaseRouter.use('/suppliers', supplierRoutes);
purchaseRouter.use('/requests', purchaseRequestRoutes);
purchaseRouter.use('/orders', purchaseOrderRoutes);
purchaseRouter.use('/receipts', receiptRoutes);
purchaseRouter.use('/bills', supplierBillRoutes);

export { purchaseRouter };
