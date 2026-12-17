import { getActiveStayController } from '../controllers/stays.controller.ts';
import { Router } from 'express';

const guestRouter = Router();

guestRouter.get('/stay/:userId', getActiveStayController);

export default guestRouter;
