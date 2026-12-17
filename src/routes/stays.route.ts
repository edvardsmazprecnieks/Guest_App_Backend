import { Router } from 'express';
import {
	createStayController,
	editStayController,
	getCurrentUpcomingStays,
	getPaginatedStays,
	getStayAndEntitiesController,
	replaceEntitiesInStay,
} from '../controllers/stays.controller.ts';

const stayRouter = Router();

stayRouter.get('/upcoming', getCurrentUpcomingStays);
stayRouter.get('/all', getPaginatedStays);
stayRouter.post('/add', createStayController);
stayRouter.get('/:stayId', getStayAndEntitiesController);
stayRouter.post('/:stayId/edit', editStayController);
stayRouter.put('/:stayId/entities', replaceEntitiesInStay);

export default stayRouter;
