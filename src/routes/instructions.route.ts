import { Router } from 'express';
import {
	getLastUsedInstructions,
	getInstructions,
	getActiveInstructionsController,
} from '../controllers/instructions.controller.ts';
import { requireRole } from '../middleware/auth.middleware.ts';

const instructionsRouter = Router();

instructionsRouter.get('/', requireRole('HOST'), getInstructions);
instructionsRouter.get('/last', requireRole('HOST'), getLastUsedInstructions);
instructionsRouter.get(
	'/user/:userId',
	requireRole('GUEST'),
	getActiveInstructionsController,
);

export default instructionsRouter;
