import type { Request, Response } from 'express';
import {
	findDeviceByEntityName,
	getAllowedEntities,
	getEntityByHaId,
	setLightState,
} from '../services/entities.service.ts';
import { getActiveStayByUserId } from '../services/stays.service.ts';
import { auditLogTable } from '../db/schema.ts';
import { db } from '../db/db.ts';
import { writeAudit } from './audit.controller.ts';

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

	const userId = res.locals.user.id as number;

	if (!entityId || !entityId.startsWith('light.')) {
		res.status(400).json({ error: 'Entity is not type light' });
		return;
	}

	if (state !== 'on' && state !== 'off') {
		res.status(400).json({ error: 'state must be on or off' });
		return;
	}

	try {
		const stay = await getActiveStayByUserId(userId);
		const entity = await findDeviceByEntityName(
			db,
			String(req.body.entityId),
		);

		if (!entity) {
			res.status(400).json({ error: 'Entity not found' });
		}

		const allowed =
			!!stay && stay.entities.some((e) => e.entityId === entityId);
		if (!allowed) {
			await writeAudit(Number(userId), entity.id, state, false);
			res.status(403).json({
				error: 'Entity not allowed for this stay.',
			});
			return;
		}
		const result = await setLightState(entityId, state);
		await writeAudit(Number(userId), entity.id, state, true);
		res.status(200).json({ data: result });
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}
