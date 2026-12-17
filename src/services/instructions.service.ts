import { db, type DbTransaction } from '../db/db.ts';
import { instructionsTable, staysTable } from '../db/schema.ts';
import { desc, eq } from 'drizzle-orm';
import { getActiveStayIdByUserId } from './stays.service.ts';

export type AddInstructionsInput = Pick<
	typeof instructionsTable.$inferInsert,
	'wifiName' | 'wifiPassword' | 'instructions'
>;

export async function findLastUsedInstructions() {
	return db
		.select()
		.from(instructionsTable)
		.orderBy(desc(instructionsTable.lastAppliedOrCreated))
		.limit(1);
}

export async function findInstructionsById(instructionsId: number) {
	return db
		.select()
		.from(instructionsTable)
		.where(eq(instructionsTable.id, instructionsId))
		.limit(1);
}

export async function findInstructionsByStayId(
	database: typeof db | DbTransaction,
	stayId: number,
) {
	return database
		.select({
			instructions: instructionsTable.instructions,
			wifiName: instructionsTable.wifiName,
			wifiPassword: instructionsTable.wifiPassword,
		})
		.from(instructionsTable)
		.innerJoin(
			staysTable,
			eq(instructionsTable.id, staysTable.instructionsId),
		)
		.where(eq(staysTable.id, stayId))
		.limit(1);
}

export async function getActiveStaysInstructions(userId: number) {
	return db.transaction(async (tx) => {
		const stayId = await getActiveStayIdByUserId(tx, userId);
		if (!stayId) return undefined;
		const [instructions] = await findInstructionsByStayId(tx, stayId);
		if (!instructions) return undefined;
		return instructions;
	});
}

export async function addInstructions(
	database: typeof db | DbTransaction,
	input: AddInstructionsInput,
) {
	const [instructions] = await database
		.insert(instructionsTable)
		.values({
			wifiName: input.wifiName,
			wifiPassword: input.wifiPassword,
			instructions: input.instructions,
		})
		.returning({ id: instructionsTable.id });

	return instructions.id;
}

export async function updateInstructions(
	database: typeof db | DbTransaction,
	input: AddInstructionsInput,
	instructionsId: number,
) {
	await database
		.update(instructionsTable)
		.set({
			instructions: input.instructions,
			wifiName: input.wifiName,
			wifiPassword: input.wifiPassword,
		})
		.where(eq(instructionsTable.id, instructionsId));
}
