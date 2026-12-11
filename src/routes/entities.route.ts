import { Router } from 'express';
import {
	listStates,
	controlLight,
} from '../controllers/entities.controller.ts';

const router = Router();

router.get('/', listStates);
router.post('/lights', controlLight);

export default router;
