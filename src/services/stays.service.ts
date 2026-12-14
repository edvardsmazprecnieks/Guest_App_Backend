import { db, type DbTransaction } from '../db/db.ts';
import { entityStayTable, staysTable } from '../db/schema.ts';
import { asc, gte, sql, desc, count } from 'drizzle-orm';
import { type CreateGuestInput, addOrFindGuest } from './users.service.ts';
import {
	addInstructions,
	type AddInstructionsInput,
} from './instructions.service.ts';
import {
	addMultipleEntities,
	type CreateEntityInput,
} from './entities.service.ts';

type AddStayInput = Pick<
	typeof staysTable.$inferInsert,
	'arrivalTime' | 'departureTime'
>;

export type CreateStayInput = CreateGuestInput & {
	arrivalTime: string;
	departureTime: string;
	instructionsId?: number;
	entities: CreateEntityInput[];
} & AddInstructionsInput;

export async function getFiveCurrentUpcomingStays() {
	return db
		.select()
		.from(staysTable)
		.where(gte(staysTable.departureTime, sql`(SELECT CURRENT_DATE)`))
		.orderBy(asc(staysTable.arrivalTime), desc(staysTable.id))
		.limit(5);
}

export async function getStaysPaginated(page: number) {
	const pageSize = 5;
	const offset = (page - 1) * pageSize;

	const stays = db
		.select()
		.from(staysTable)
		.orderBy(desc(staysTable.departureTime), desc(staysTable.id))
		.limit(pageSize)
		.offset(offset);

	const [staysData, countDatabaseRows] = await Promise.all([
		stays,
		db.select({ total: count() }).from(staysTable),
	]);

	const pageCount = Math.ceil((countDatabaseRows[0]?.total ?? 0) / pageSize);
	return { staysData, page, pageCount };
}

export async function addStayToTable(
	database: typeof db | DbTransaction,
	input: AddStayInput,
	userId: number,
	instructionsId: number | null,
) {
	const [stay] = await database
		.insert(staysTable)
		.values({
			userId,
			arrivalTime: input.arrivalTime,
			departureTime: input.departureTime,
			accessAllowed: true,
			instructionsId,
		})
		.returning();

	return stay;
}

export async function assignEntitiesToStay(
	database: typeof db | DbTransaction,
	entityList: number[],
	stayId: number,
) {
	if (entityList.length === 0) return;
	const rows = entityList.map((entityId) => ({
		entityId,
		stayId,
	}));

	await database.insert(entityStayTable).values(rows);
}

export async function createStay(input: CreateStayInput) {
	return db.transaction(async (tx) => {
		const guestInfo = await addOrFindGuest(tx, {
			name: input.name,
			email: input.email,
		});

		if (!guestInfo) throw new Error('Failed to create or find Guest');

		const instructionsFields = {
			wifiName: input.wifiName,
			wifiPassword: input.wifiPassword,
			instructions: input.instructions,
		};

		let instructionsId: number | null = null;

		if (!input.instructionsId) {
			const instructionsAdded = Object.values(instructionsFields).some(
				(value) => typeof value === 'string' && value.trim().length > 0,
			);

			instructionsId = instructionsAdded
				? await addInstructions(tx, instructionsFields)
				: null;
		} else {
			instructionsId = input.instructionsId;
		}

		const arrivalTime = new Date(input.arrivalTime);
		const departureTime = new Date(input.departureTime);

		const entityIds = await addMultipleEntities(tx, input.entities ?? []);

		const stay = await addStayToTable(
			tx,
			{
				arrivalTime,
				departureTime,
			},
			guestInfo.guestId,
			instructionsId,
		);

		await assignEntitiesToStay(tx, entityIds, stay.id);

		return { guestInfo, stay, instructionsId };
	});
}
