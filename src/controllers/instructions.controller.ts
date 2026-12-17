import type { Request, Response } from 'express';
import {
	findLastUsedInstructions,
	findInstructionsById,
	getActiveStaysInstructions,
} from '../services/instructions.service.ts';

export async function getLastUsedInstructions(_req: Request, res: Response) {
	try {
		const instructions = await findLastUsedInstructions();
		res.status(200).json(instructions);
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function getInstructions(req: Request, res: Response) {
	try {
		const instructions = await findInstructionsById(
			Number(req.query.instructionsId),
		);
		res.status(200).json(instructions);
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}

export async function getActiveInstructionsController(
	req: Request,
	res: Response,
) {
	try {
		const userId = Number(req.params.userId);
		const instructions = await getActiveStaysInstructions(userId);

		if (!instructions)
			return res
				.status(403)
				.json({ error: 'No instructions for active stay' });
		res.status(200).json(instructions);
	} catch (error) {
		res.status(502).json({ error: (error as Error).message });
	}
}
