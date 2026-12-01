import { customersApi } from './customersApi';
import { quotationsApi } from './quotationsApi';
import { ordersApi } from './ordersApi';
import { invoicesApi } from './invoicesApi';
import { paymentsApi } from './paymentsApi';

export const salesApi = {
  customers: customersApi,
  quotations: quotationsApi,
  orders: ordersApi,
  invoices: invoicesApi,
  payments: paymentsApi,
};

export { customersApi, quotationsApi, ordersApi, invoicesApi, paymentsApi };
