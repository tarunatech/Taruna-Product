import { Router } from 'express';
import { leadRoutes } from './leads/routes/lead.routes';
import { opportunityRoutes } from './opportunities/routes/opportunity.routes';
import { crmCustomerRoutes } from './customers/routes/customer.routes';
import { contactRoutes } from './contacts/routes/contact.routes';
import { activityRoutes } from './activities/routes/activity.routes';
import { followupRoutes } from './followups/routes/followup.routes';
import { crmDashboardRoutes } from './dashboard/routes/crmDashboard.routes';

const crmRouter = Router();

crmRouter.use('/dashboard', crmDashboardRoutes);
crmRouter.use('/leads', leadRoutes);
crmRouter.use('/opportunities', opportunityRoutes);
crmRouter.use('/customers', crmCustomerRoutes);
crmRouter.use('/contacts', contactRoutes);
crmRouter.use('/activities', activityRoutes);
crmRouter.use('/followups', followupRoutes);

export { crmRouter };
