import { Router } from 'express';
import {
	listStates,
	controlLight,
	getEntityState,
} from '../controllers/entities.controller.ts';

const entitiesRouter = Router();

entitiesRouter.get('/', listStates);
entitiesRouter.get('/get', getEntityState);
entitiesRouter.post('/lights', controlLight);

export default entitiesRouter;
