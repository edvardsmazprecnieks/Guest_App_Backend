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
import { createHostAccount, hostExists } from '../services/users.service.ts';
import { allow } from '../auth/rate-limit.ts';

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

export const hostSetupStatus: RequestHandler = async (_req, res) => {
	res.json({ needed: !(await hostExists()) });
};

export const hostSetup: RequestHandler = async (req, res) => {
	if (!(await allow(`setup:ip:${req.ip ?? 'unknown'}`, 5))) {
		res.status(429).json({ error: 'Try again later' });
		return;
	}

	const name = String(req.body?.name ?? '').trim();
	const email = String(req.body?.email ?? '')
		.trim()
		.toLowerCase();
	const password = String(req.body?.password ?? '');

	if (!name || !email.includes('@') || password.length < 12) {
		res.status(400).json({
			error: 'Enter a name, a valid email and a password of 12+ characters',
		});
		return;
	}

	if (!(await createHostAccount(name, email, password))) {
		res.status(409).json({ error: 'Host already exists' });
		return;
	}

	res.sendStatus(201);
};
