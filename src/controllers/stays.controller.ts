import type { Request, Response } from 'express';
import {
	createStay,
	type CreateStayInput,
	editStay,
	getActiveStayByUserId,
	getFiveCurrentUpcomingStays,
	getStayById,
	getStaysPaginated,
	replaceEntitiesAssignedToStay,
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
		const search = req.query.search ?? '';
		const date = req.query.date ?? '';
		if (typeof search !== 'string' || typeof date !== 'string') {
			res.status(400).json({ error: 'Invalid query parameters' });
			return;
		}
		const result = await getStaysPaginated(page, { search, date });
		res.status(200).json(result);
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function getStayAndEntitiesController(
	req: Request,
	res: Response,
) {
	try {
		const { stayId } = req.params;
		if (!stayId) {
			res.status(400).json({ error: 'Stay id not provided' });
		}

		const stay = await getStayById(Number(stayId));
		if (!stay) {
			res.status(404).json({ error: 'Stay not found' });
		}

		res.status(200).json(stay);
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
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function editStayController(req: Request, res: Response) {
	try {
		const { stayId } = req.params;
		if (!stayId) {
			res.status(400).json({ error: 'Stay id not provided' });
		}
		const body = req.body as CreateStayInput;

		await editStay(body, Number(stayId));

		res.status(200).end();
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function replaceEntitiesInStay(req: Request, res: Response) {
	const stayId = Number(req.params.stayId);

	if (!stayId) {
		res.status(400).json({ error: 'Stay id not provided' });
	}

	const entities = req.body?.entities;

	if (!entities || !Array.isArray(entities)) {
		res.status(400).json({ error: 'Entities not provided' });
	}

	try {
		await replaceEntitiesAssignedToStay(stayId, entities);

		res.status(204).end();
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function getActiveStayController(req: Request, res: Response) {
	try {
		const userId = Number(req.params.userId);
		const stay = await getActiveStayByUserId(userId);

		if (!stay) {
			res.status(403).json({ error: 'No active stay' });
		}
		res.status(200).json(stay);
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}
