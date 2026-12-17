import { db, type DbTransaction } from '../db/db.ts';
import { entityStayTable, staysTable, usersTable } from '../db/schema.ts';
import {
	asc,
	gte,
	sql,
	desc,
	count,
	eq,
	and,
	ilike,
	inArray,
	gt,
	lte,
} from 'drizzle-orm';
import { type CreateGuestInput, addOrFindGuest } from './users.service.ts';
import {
	addInstructions,
	type AddInstructionsInput,
	findInstructionsById,
	updateInstructions,
} from './instructions.service.ts';
import {
	addMultipleEntities,
	type CreateEntityInput,
	getEntitiesByStayId,
	getStatesByStayId,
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
		.select({
			id: staysTable.id,
			guestName: usersTable.name,
			stayFrom: staysTable.arrivalTime,
			stayTo: staysTable.departureTime,
		})
		.from(staysTable)
		.innerJoin(usersTable, eq(staysTable.userId, usersTable.id))
		.where(gte(staysTable.departureTime, sql`(SELECT CURRENT_DATE)`))
		.orderBy(asc(staysTable.arrivalTime), desc(staysTable.id))
		.limit(5);
}

export async function getStaysPaginated(
	page: number,
	{ search = '', date = '' }: { search?: string; date?: string } = {},
) {
	const pageSize = 5;
	const offset = (page - 1) * pageSize;

	const escapedSearch = search.replace(/[\\%_]/g, '\\$&');
	const timezone = process.env.PROPERTY_TIME_ZONE;

	const where = and(
		search ? ilike(usersTable.name, `%${escapedSearch}%`) : undefined,
		date
			? sql`(
				${staysTable.arrivalTime} <
					((${date}::date + 1)::timestamp AT TIME ZONE ${timezone})
				AND
				${staysTable.departureTime} >=
	      			(${date}::date::timestamp AT TIME ZONE ${timezone})
			)`
			: undefined,
	);

	const stays = db
		.select({
			id: staysTable.id,
			guestName: usersTable.name,
			stayFrom: staysTable.arrivalTime,
			stayTo: staysTable.departureTime,
		})
		.from(staysTable)
		.innerJoin(usersTable, eq(staysTable.userId, usersTable.id))
		.where(where)
		.orderBy(desc(staysTable.departureTime), desc(staysTable.id))
		.limit(pageSize)
		.offset(offset);

	const [staysData, countDatabaseRows] = await Promise.all([
		stays,
		db
			.select({ total: count() })
			.from(staysTable)
			.innerJoin(usersTable, eq(staysTable.userId, usersTable.id))
			.where(where),
	]);

	const pageCount = Math.ceil((countDatabaseRows[0]?.total ?? 0) / pageSize);
	return { staysData, page, pageCount };
}

export async function getStayById(id: number) {
	return db.transaction(async (tx) => {
		const [stay] = await tx
			.select({
				userName: usersTable.name,
				stayFrom: staysTable.arrivalTime,
				stayTo: staysTable.departureTime,
				userEmail: usersTable.email,
				instructionsId: staysTable.instructionsId,
			})
			.from(staysTable)
			.leftJoin(usersTable, eq(staysTable.userId, usersTable.id))
			.where(eq(staysTable.id, id))
			.limit(1);

		if (!stay) return undefined;

		const entities = (await getEntitiesByStayId(tx, Number(id))) ?? [];

		const timezone = process.env.PROPERTY_TIME_ZONE ?? null;

		const instructions =
			(await findInstructionsById(Number(stay.instructionsId))) ?? [];

		return { ...stay, entities, timezone, instructions };
	});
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

export async function updateTimesInStay(
	database: typeof db | DbTransaction,
	input: AddStayInput,
	stayId: number,
) {
	await database
		.update(staysTable)
		.set({
			arrivalTime: input.arrivalTime,
			departureTime: input.departureTime,
		})
		.where(eq(staysTable.id, stayId));
}

export async function revokeAccess(
	database: typeof db | DbTransaction,
	stayId: number,
) {
	await database
		.update(staysTable)
		.set({ accessAllowed: false })
		.where(eq(staysTable.id, stayId));
}

export async function assignMultipleEntitiesToStay(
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

export async function removeMultipleEntitiesFromStay(
	database: typeof db | DbTransaction,
	entityIds: number[],
	stayId: number,
) {
	await database
		.delete(entityStayTable)
		.where(
			and(
				eq(entityStayTable.stayId, stayId),
				inArray(entityStayTable.entityId, entityIds),
			),
		);
}

export async function replaceEntitiesAssignedToStay(
	stayId: number,
	entityList: string[],
) {
	const receivedSet = new Set(entityList);

	await db.transaction(async (tx) => {
		const [stay] = await tx
			.select({ id: staysTable.id })
			.from(staysTable)
			.where(eq(staysTable.id, stayId))
			.for('update');

		if (!stay) {
			return undefined;
		}

		const currentEntities = await getEntitiesByStayId(tx, stay.id);

		const currentSet = new Set(currentEntities.map((row) => row.entityId));

		const toAdd = [...receivedSet].filter(
			(entityId) => !currentSet.has(entityId),
		);

		const toRemove = currentEntities
			.filter(({ entityId }) => !receivedSet.has(entityId))
			.map(({ id }) => id);

		if (toAdd.length > 0) {
			const addedEntities = await addMultipleEntities(
				tx,
				toAdd.map((haEntity) => ({ haEntity })),
			);

			await assignMultipleEntitiesToStay(tx, addedEntities, stayId);
		}

		if (toRemove.length > 0) {
			await removeMultipleEntitiesFromStay(tx, toRemove, stayId);
		}
	});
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

		await assignMultipleEntitiesToStay(tx, entityIds, stay.id);

		return { guestInfo, stay, instructionsId };
	});
}

export async function editStay(input: CreateStayInput, stayId: number) {
	return db.transaction(async (tx) => {
		if (!stayId) throw new Error('stayId is missing');

		const currentStay = await getStayById(stayId);

		if (!currentStay) throw new Error('Stay not found in database');

		const instructionsFields = {
			wifiName: input.wifiName,
			wifiPassword: input.wifiPassword,
			instructions: input.instructions,
		};

		const arrivalTime = new Date(input.arrivalTime);
		const departureTime = new Date(input.departureTime);

		if (input.entities !== undefined) {
			await replaceEntitiesAssignedToStay(
				stayId,
				input.entities.map(({ haEntity }) => haEntity),
			);
		}

		const instructionsChanged =
			currentStay.instructions[0]?.instructions !==
			instructionsFields.instructions;

		if (currentStay.instructionsId === null) {
			const instId = await addInstructions(tx, instructionsFields);
			await tx
				.update(staysTable)
				.set({ instructionsId: instId })
				.where(eq(staysTable.id, stayId));
		} else if (instructionsChanged) {
			await updateInstructions(
				tx,
				instructionsFields,
				currentStay.instructionsId,
			);
		}

		const timeChanged =
			currentStay.stayFrom !== new Date(input.arrivalTime) ||
			currentStay.stayTo !== new Date(input.departureTime);

		if (timeChanged) {
			await updateTimesInStay(tx, { arrivalTime, departureTime }, stayId);
		}
	});
}

export async function getActiveStayIdByUserId(
	database: typeof db | DbTransaction,
	userId: number,
) {
	const [stay] = await database
		.select({ id: staysTable.id })
		.from(staysTable)
		.where(
			and(
				eq(staysTable.userId, userId),
				eq(staysTable.accessAllowed, true),
				lte(staysTable.arrivalTime, sql`now()`),
				gt(staysTable.departureTime, sql`now()`),
			),
		)
		.limit(1);

	if (!stay) return undefined;

	return stay.id;
}

export async function getActiveStayByUserId(userId: number) {
	return db.transaction(async (tx) => {
		const stayId = await getActiveStayIdByUserId(tx, userId);

		if (!stayId) return undefined;

		const entities = (await getStatesByStayId(tx, Number(stayId))) ?? [];

		const timezone = process.env.PROPERTY_TIME_ZONE ?? null;

		return { stayId, entities, timezone };
	});
}
