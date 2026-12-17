import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { db } from '../db/db.ts';
import { auditLogTable, entityTable, usersTable } from '../db/schema.ts';

export async function getAuditPaginated(
	page: number,
	{ search = '', result = 'all' }: { search?: string; result?: string } = {},
) {
	const pageSize = 5;
	const offset = (page - 1) * pageSize;
	const escapedSearch = search.replace(/[\\%_]/g, '\\$&');

	const where = and(
		search ? ilike(usersTable.name, `%${escapedSearch}%`) : undefined,
		result === 'success' ? eq(auditLogTable.result, true) : undefined,
		result === 'failure' ? eq(auditLogTable.result, false) : undefined,
	);

	const rows = db
		.select({
			id: auditLogTable.id,
			timestamp: auditLogTable.timestamp,
			guestName: usersTable.name,
			entityName: entityTable.name,
			result: auditLogTable.result,
			action: auditLogTable.action,
		})
		.from(auditLogTable)
		.innerJoin(usersTable, eq(auditLogTable.guestId, usersTable.id))
		.innerJoin(entityTable, eq(auditLogTable.entityId, entityTable.id))
		.where(where)
		.orderBy(desc(auditLogTable.timestamp), desc(auditLogTable.id))
		.limit(pageSize)
		.offset(offset);

	const [auditData, countRows] = await Promise.all([
		rows,
		db
			.select({ total: count() })
			.from(auditLogTable)
			.innerJoin(usersTable, eq(auditLogTable.guestId, usersTable.id))
			.where(where),
	]);

	const pageCount = Math.max(
		1,
		Math.ceil((countRows[0]?.total ?? 0) / pageSize),
	);
	return { auditData, page, pageCount };
}
