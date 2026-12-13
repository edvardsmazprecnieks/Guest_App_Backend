import type { Request, Response } from 'express';
import {
	findLastUsedInstructions,
	findInstructionsById,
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
