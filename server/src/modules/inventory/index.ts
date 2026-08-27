import { Router } from 'express';
import './permissions/inventory.permissions';
import { categoryRoutes } from './categories/routes/category.routes';
import { warehouseRoutes } from './warehouses/routes/warehouse.routes';
import { productRoutes } from './products/routes/product.routes';
import { stockRoutes } from './stock/routes/stock.routes';
import { transferRoutes } from './transfers/routes/transfer.routes';
import { adjustmentRoutes } from './adjustments/routes/adjustment.routes';

const inventoryRouter = Router();

inventoryRouter.use('/categories', categoryRoutes);
inventoryRouter.use('/warehouses', warehouseRoutes);
inventoryRouter.use('/products', productRoutes);
inventoryRouter.use('/stock', stockRoutes);
inventoryRouter.use('/transfers', transferRoutes);
inventoryRouter.use('/adjustments', adjustmentRoutes);

export { inventoryRouter };
