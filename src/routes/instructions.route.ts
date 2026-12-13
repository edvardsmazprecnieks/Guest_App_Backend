import { Router } from 'express';
import {
	getLastUsedInstructions,
	getInstructions,
} from '../controllers/instructions.controller.ts';

const instructionsRouter = Router();

instructionsRouter.get('/', getInstructions);
instructionsRouter.get('/last', getLastUsedInstructions);

export default instructionsRouter;
