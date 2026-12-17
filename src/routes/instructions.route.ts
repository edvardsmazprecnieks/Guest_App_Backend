import { Router } from 'express';
import {
	getLastUsedInstructions,
	getInstructions,
	getActiveInstructionsController,
} from '../controllers/instructions.controller.ts';

const instructionsRouter = Router();

instructionsRouter.get('/', getInstructions);
instructionsRouter.get('/last', getLastUsedInstructions);
instructionsRouter.get('/user/:userId', getActiveInstructionsController);

export default instructionsRouter;
