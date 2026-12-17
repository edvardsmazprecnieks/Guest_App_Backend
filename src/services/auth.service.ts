import { randomUUID } from 'node:crypto';
import { allow } from '../auth/rate-limit.ts';
import { db } from '../db/db.ts';
import { findUserByEmail, findUserById } from './users.service.ts';
import {
	codeMac,
	hashToken,
	matchesCode,
	newCode,
	newSessionToken,
} from '../auth/crypto.ts';
import { emailLoginCodes, sessions, usersTable } from '../db/schema.ts';
import { eq, lte, sql } from 'drizzle-orm';
import { sendCode } from '../auth/mail.ts';
import { verify } from 'argon2';

export const resendCodeTimeMinutes = 2;
export const resendCodeTimeMs = resendCodeTimeMinutes * 60 * 1000;
export const codeExpiryTimeMinutes = 10;
export const codeExpiryTimeMs = codeExpiryTimeMinutes * 60 * 1000;
export const idleExpiryTimeMinutes = 30;
export const idleExpiryTimeMs = idleExpiryTimeMinutes * 60 * 1000;
export const sessionExpiryTimeHours = 5;
export const sessionExpiryTimeMs = sessionExpiryTimeHours * 60 * 60 * 1000;

export async function startLogin(email: string, ip: string, password?: string) {
	if (!(await allow(`send:ip:${ip}`, 20))) return null;

	const challenge = randomUUID();
	if (!(await allow(`send:email:${ip}`, 5))) return { challenge };

	const user = await findUserByEmail(db, email);

	let passwordVerified = false;

	if (user?.type === 'HOST' && user.passwordHash && password !== undefined) {
		passwordVerified = await verify(user.passwordHash, password);
	}

	if (!user || (user.type === 'HOST' && !passwordVerified))
		return { challenge };

	const now = new Date();
	const code = newCode();
	const values = {
		id: challenge,
		email,
		code: codeMac(challenge, code),
		passwordVerified,
		failedAttempts: 0,
		resendAfter: new Date(now.getTime() + resendCodeTimeMs),
		expiresAt: new Date(now.getTime() + codeExpiryTimeMs),
		usedAt: null,
	};

	const [issued] = await db
		.insert(emailLoginCodes)
		.values({ userId: user.id, ...values })
		.onConflictDoUpdate({
			target: emailLoginCodes.userId,
			set: values,
			setWhere: lte(emailLoginCodes.resendAfter, now),
		})
		.returning({ id: emailLoginCodes.id });

	if (issued) {
		void sendCode(email, code)
			.catch(async () => {
				await db
					.delete(emailLoginCodes)
					.where(eq(emailLoginCodes.id, challenge));
				console.error('Email delivery failed');
			})
			.catch(() =>
				console.error(
					'Failed to clear undelivered login challenge from db',
				),
			);
	}

	return { challenge };
}

export async function verifyLogin(
	challengeId: string,
	code: string,
	ip: string,
	previousToken: string | null,
) {
	if (!(await allow(`verify:ip:${ip}`, 50)))
		return { kind: 'limited' } as const;

	const [attemptedUser] = await db
		.select({ id: emailLoginCodes.userId })
		.from(emailLoginCodes)
		.where(eq(emailLoginCodes.id, challengeId))
		.limit(1);

	if (!attemptedUser) return { kind: 'invalid' } as const;

	if (!(await allow(`verify:user:${attemptedUser.id}`, 15))) {
		return { kind: 'invalid' } as const;
	}

	return db.transaction(async (tx) => {
		const [challenge] = await tx
			.select()
			.from(emailLoginCodes)
			.where(eq(emailLoginCodes.id, challengeId))
			.for('update');

		const now = new Date();

		if (
			!challenge ||
			challenge.usedAt ||
			challenge.expiresAt <= now ||
			challenge.failedAttempts >= 5
		) {
			return { kind: 'invalid' } as const;
		}

		if (!matchesCode(challengeId, code, challenge.code)) {
			await tx
				.update(emailLoginCodes)
				.set({
					failedAttempts: sql`${emailLoginCodes.failedAttempts} + 1`,
				})
				.where(eq(emailLoginCodes.id, challengeId));

			return { kind: 'invalid' } as const;
		}

		const user = await findUserById(tx, challenge.userId);

		if (!user || (user.type === 'HOST' && !challenge.passwordVerified)) {
			return { kind: 'invalid' } as const;
		}

		const token = newSessionToken();

		await tx
			.update(emailLoginCodes)
			.set({ usedAt: now })
			.where(eq(emailLoginCodes.id, challengeId));

		if (previousToken) {
			await tx
				.delete(sessions)
				.where(eq(sessions.tokenHash, hashToken(previousToken)));
		}

		await tx.insert(sessions).values({
			tokenHash: hashToken(token),
			userId: user.id,
			idleExpiresAt: new Date(now.getTime() + idleExpiryTimeMs),
			expiresAt: new Date(now.getTime() + sessionExpiryTimeMs),
		});

		return { kind: 'ok', user, token } as const;
	});
}
