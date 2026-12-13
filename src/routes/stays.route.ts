import { Router } from 'express';
import {
	createStayController,
	getCurrentUpcomingStays,
	getPaginatedStays,
} from '../controllers/stays.controller.ts';

const stayRouter = Router();

stayRouter.get('/upcoming', getCurrentUpcomingStays);
stayRouter.get('/all', getPaginatedStays);
stayRouter.post('/add', createStayController);

export default stayRouter;
