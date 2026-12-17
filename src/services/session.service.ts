import { and, eq, gt, sql } from 'drizzle-orm';
import { sessions, usersTable } from '../db/schema.ts';
import { hashToken } from '../auth/crypto.ts';
import { db } from '../db/db.ts';
import { idleExpiryTimeMs } from './auth.service.ts';

function liveSession(token: string) {
	return and(
		eq(sessions.tokenHash, hashToken(token)),
		gt(sessions.idleExpiresAt, sql`now()`),
		gt(sessions.expiresAt, sql`now()`),
	);
}

export async function getSessionUser(token: string) {
	const [user] = await db
		.select({
			id: usersTable.id,
			email: usersTable.email,
			name: usersTable.name,
			type: usersTable.type,
		})
		.from(sessions)
		.innerJoin(usersTable, eq(usersTable.id, sessions.userId))
		.where(liveSession(token))
		.limit(1);
	return user ?? null;
}

export async function touchSession(token: string) {
	const [row] = await db
		.update(sessions)
		.set({
			idleExpiresAt: sql`least(${sessions.expiresAt}, now() + ${idleExpiryTimeMs} * interval '1 millisecond')`,
		})
		.where(liveSession(token))
		.returning({ userId: sessions.userId });

	return row !== undefined;
}

export async function revokeSession(token: string) {
	await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
