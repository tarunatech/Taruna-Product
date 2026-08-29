import { Router } from 'express';
import './permissions/purchase.permissions';
import { supplierRoutes } from './suppliers/routes/supplier.routes';
import { purchaseRequestRoutes } from './purchaseRequests/routes/purchaseRequest.routes';
import { purchaseOrderRoutes } from './purchaseOrders/routes/purchaseOrder.routes';
import { receiptRoutes } from './receipts/routes/receipt.routes';
import { supplierBillRoutes } from './supplierBills/routes/supplierBill.routes';

const purchaseRouter = Router();

purchaseRouter.use('/suppliers', supplierRoutes);
purchaseRouter.use('/requests', purchaseRequestRoutes);
purchaseRouter.use('/orders', purchaseOrderRoutes);
purchaseRouter.use('/receipts', receiptRoutes);
purchaseRouter.use('/bills', supplierBillRoutes);

export { purchaseRouter };
