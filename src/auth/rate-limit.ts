import { sql } from 'drizzle-orm';
import { db } from '../db/db.ts';
import { authRateLimits } from '../db/schema.ts';
import { rateKey } from './crypto.ts';

const RATE_WINDOW_MS = 15 * 60000;

export async function allow(key: string, max: number): Promise<boolean> {
	const expiry = sql`now() + ${RATE_WINDOW_MS}::double precision * interval '1 millisecond'`;

	const [row] = await db
		.insert(authRateLimits)
		.values({ key: rateKey(key), count: 1, expiresAt: expiry })
		.onConflictDoUpdate({
			target: authRateLimits.key,
			set: {
				count: sql`case when ${authRateLimits.expiresAt} <= now() then 1 else ${authRateLimits.count} + 1 end`,
				expiresAt: sql`case when ${authRateLimits.expiresAt} <= now() then ${expiry} else ${authRateLimits.expiresAt} end`,
			},
			setWhere: sql`${authRateLimits.expiresAt} <= now() or ${authRateLimits.count} < ${max}`,
		})
		.returning({ count: authRateLimits.count });

	return row !== undefined;
}
