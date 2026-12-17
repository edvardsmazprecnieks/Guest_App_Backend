import type { Request, RequestHandler } from 'express';
import { getSessionUser } from '../services/session.service.ts';

export const appURL = new URL(process.env.APP_ORIGIN!);
export const secure = appURL.protocol === 'https:';
export const cookieName = secure ? '__Host-session' : 'session';

export function readSessionToken(req: Request): string | null {
	const token: unknown = req.cookies?.[cookieName];
	return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token)
		? token
		: null;
}

export const requireSameOrigin: RequestHandler = (req, res, next) => {
	if (
		!['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
		req.get('Origin') !== appURL.origin
	) {
		res.status(403).json({ error: 'Invalid request origin.' });
		return;
	}
	next();
};

export const noStore: RequestHandler = (_req, res, next) => {
	res.set('Cache-Control', 'no-store');
	next();
};

export const requireAuth: RequestHandler = async (req, res, next) => {
	const token = readSessionToken(req);
	const user = token ? await getSessionUser(token) : null;

	if (!user) {
		res.sendStatus(401);
		return;
	}

	res.locals.user = user;
	next();
};

export const requireRole =
	(type: 'HOST' | 'GUEST'): RequestHandler =>
	async (req, res, next) => {
		const token = readSessionToken(req);
		const user = token ? await getSessionUser(token) : null;

		if (!user) {
			res.sendStatus(401);
			return;
		}

		if (user.type !== type) {
			res.sendStatus(403);
			return;
		}

		res.locals.user = user;
		next();
	};
