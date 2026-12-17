import type { RequestHandler } from 'express';
import {
	sessionExpiryTimeMs,
	startLogin,
	verifyLogin,
} from '../services/auth.service.ts';
import {
	cookieName,
	readSessionToken,
	secure,
} from '../middleware/auth.middleware.ts';
import { revokeSession, touchSession } from '../services/session.service.ts';

export const start: RequestHandler = async (req, res) => {
	const email = req.body.email;
	const password = req.body.password;

	if (!email) {
		res.status(400).json({ error: 'Enter an email address' });
		return;
	}

	const result = await startLogin(email, req.ip ?? 'unknown', password);

	if (!result) {
		res.status(429).json({ error: 'Try again later' });
		return;
	}

	res.status(202).json(result);
};

export const verify: RequestHandler = async (req, res) => {
	const data = req.body;

	if (!data) {
		res.status(400).json({ error: 'Invalid or expired code' });
		return;
	}

	const result = await verifyLogin(
		data.challenge,
		data.code,
		req.ip ?? 'unknown',
		readSessionToken(req),
	);

	if (result.kind === 'limited') {
		res.status(429).json({ error: 'Try again later' });
		return;
	} else if (result.kind === 'invalid') {
		res.status(429).json({ error: 'Invalid or expired code' });
		return;
	}

	res.cookie(cookieName, result.token, {
		httpOnly: true,
		secure: secure,
		sameSite: 'lax',
		path: '/',
		maxAge: sessionExpiryTimeMs,
	});
	const { id, email, name, type } = result.user;
	res.json({ user: { id, email, name, type } });
};

export const me: RequestHandler = (_req, res) => {
	res.json({ user: res.locals.user });
};

export const activity: RequestHandler = async (req, res) => {
	const token = readSessionToken(req);
	res.sendStatus(token && (await touchSession(token)) ? 204 : 401);
};

export const logout: RequestHandler = async (req, res) => {
	const token = readSessionToken(req);
	if (token) await revokeSession(token);
	res.clearCookie(cookieName, {
		httpOnly: true,
		secure: secure,
		sameSite: 'lax',
		path: '/',
	});
	res.sendStatus(204);
};
