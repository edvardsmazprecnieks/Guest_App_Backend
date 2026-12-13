import type { Request, Response } from 'express';
import {
	getAllowedEntities,
	getEntityByHaId,
	setLightState,
} from '../services/entities.service.ts';

export async function listStates(_req: Request, res: Response) {
	try {
		const states = await getAllowedEntities();
		res.status(200).json({
			data: states,
		});
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function getEntityState(req: Request, res: Response) {
	try {
		const state = await getEntityByHaId(String(req.query.entity));
		res.status(200).json({
			data: state,
		});
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function controlLight(req: Request, res: Response) {
	const { entityId, state } = req.body as {
		entityId?: string;
		state?: 'on' | 'off';
	};

	if (!entityId || !entityId.startsWith('light.')) {
		res.status(400).json({ error: 'Entity is not type light' });
		return;
	}

	if (state !== 'on' && state !== 'off') {
		res.status(400).json({ error: 'state must be on or off' });
		return;
	}

	try {
		const result = await setLightState(entityId, state);
		res.status(200).json({ data: result });
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}
