import { Router } from 'express';
import { noStore, requireAuth } from '../middleware/auth.middleware.ts';
import {
	activity,
	hostSetup,
	hostSetupStatus,
	logout,
	me,
	start,
	verify,
} from '../controllers/auth.controller.ts';

export const authRouter = Router();

authRouter.use(noStore);
authRouter.post('/email/start', start);
authRouter.post('/email/verify', verify);
authRouter.get('/me', requireAuth, me);
authRouter.post('/activity', activity);
authRouter.post('/logout', logout);
authRouter.get('/hostsetup', hostSetupStatus);
authRouter.post('/hostsetup', hostSetup);
