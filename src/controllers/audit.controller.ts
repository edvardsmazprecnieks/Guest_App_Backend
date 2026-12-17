import type { Request, Response } from 'express';
import { getAuditPaginated } from '../services/audit.service.ts';
import { db } from '../db/db.ts';
import { auditLogTable } from '../db/schema.ts';

export async function getPaginatedAudit(req: Request, res: Response) {
	try {
		const page = Math.max(1, Number(req.query.page ?? 1) || 1);
		const search = req.query.search ?? '';
		const result = req.query.result ?? 'all';
		if (typeof search !== 'string' || typeof result !== 'string') {
			res.status(400).json({ error: 'Invalid query parameters' });
			return;
		}
		res.status(200).json(await getAuditPaginated(page, { search, result }));
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function writeAudit(
	guestId: number,
	entityId: number,
	action: 'on' | 'off',
	result: boolean,
) {
	try {
		await db.insert(auditLogTable).values({
			guestId,
			entityId,
			action,
			result,
			timestamp: new Date(),
		});
	} catch (error) {
		console.error('Audit log write failed', error);
	}
}
