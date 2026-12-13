import type { Request, Response } from 'express';
import {
	createStay,
	type CreateStayInput,
	getFiveCurrentUpcomingStays,
	getStaysPaginated,
} from '../services/stays.service.ts';

export async function getCurrentUpcomingStays(_req: Request, res: Response) {
	try {
		const stays = await getFiveCurrentUpcomingStays();
		res.status(200).json(stays);
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function getPaginatedStays(req: Request, res: Response) {
	try {
		const page = Number(req.query.page ?? 1);
		const result = await getStaysPaginated(page);
		res.status(200).json(result);
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function createStayController(req: Request, res: Response) {
	try {
		const body = req.body as CreateStayInput;

		const stay = await createStay(body);

		res.status(201).json(stay);
	} catch (error) {
		res.status(503).json({ error: (error as Error).message });
	}
}
