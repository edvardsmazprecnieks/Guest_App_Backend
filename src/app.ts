import express, { type ErrorRequestHandler, type Express } from 'express';
import entitiesRouter from './routes/entities.route.ts';
import stayRouter from './routes/stays.route.ts';
import cors from 'cors';
import instructionsRouter from './routes/instructions.route.ts';
import {
	noStore,
	requireAuth,
	requireRole,
	requireSameOrigin,
} from './middleware/auth.middleware.ts';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth.route.ts';
import guestRouter from './routes/guest.route.ts';
import auditRouter from './routes/audit.route.ts';
import { fileURLToPath } from 'node:url';

const app: Express = express();

app.disable('x-powered-by');

const appOrigin = process.env.APP_ORIGIN;

if (!appOrigin) {
	console.error('APP_ORIGIN not provided in .env');
}

app.use(
	cors({
		origin: appOrigin,
		credentials: true,
	}),
);

app.use('/api', requireSameOrigin);
app.use('/api', express.json({ limit: '8kb' }), cookieParser());

app.use('/api/states', requireAuth, entitiesRouter);
app.use('/api/stays', requireRole('HOST'), stayRouter);
app.use('/api/instructions', instructionsRouter);
app.use('/api/auth', authRouter);
app.use('/api/guest', requireRole('GUEST'), guestRouter);
app.use('/api/audit', requireRole('HOST'), auditRouter);

app.get('/api/private', noStore, requireAuth, (_req, res) => {
	res.json({ user: res.locals.user });
});

const handleError: ErrorRequestHandler = (err, _req, res, next) => {
	if (res.headersSent) {
		next(err);
		return;
	}
	res.set('Cache-Control', 'no-store');
	if (err?.type === 'entity.parse.failed') {
		res.status(400).json({ error: 'Invalid JSON.' });
		return;
	}
	if (err?.type === 'entity.too.large') {
		res.status(413).json({ error: 'Request body too large.' });
		return;
	}
	// Don't log arbitrary error objects; DB errors can include query parameters.
	console.error('Unhandled API error');
	res.status(500).json({ error: 'Internal server error.' });
};

app.use('/api', (_req, res) => {
	res.status(404).json({ error: 'API route not found.' });
});

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const indexFile = fileURLToPath(
	new URL('../public/index.html', import.meta.url),
);

app.use(express.static(publicDir));
app.get('/{*path}', (_req, res) => {
	res.sendFile(indexFile);
});

app.use(handleError);

const host = process.env.HOST ?? '127.0.0.1';

app.listen(3000, host, () => {
	console.log('Server running at http://localhost:3000');
});
