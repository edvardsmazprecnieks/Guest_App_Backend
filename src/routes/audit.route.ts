import { Router } from 'express';
import { getPaginatedAudit } from '../controllers/audit.controller.ts';

const auditRouter = Router();
auditRouter.get('/', getPaginatedAudit);
export default auditRouter;
