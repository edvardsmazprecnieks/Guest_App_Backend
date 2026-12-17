import { db, type DbTransaction } from '../db/db.ts';
import { usersTable } from '../db/schema.ts';
import { and, eq } from 'drizzle-orm';
import { hash } from 'argon2';

export type CreateGuestInput = Pick<
	typeof usersTable.$inferInsert,
	'name' | 'email'
>;

export async function findUserById(
	database: typeof db | DbTransaction,
	id: number,
) {
	const [user] = await database
		.select()
		.from(usersTable)
		.where(eq(usersTable.id, id))
		.limit(1);
	return user;
}

export async function findUserByEmail(
	database: typeof db | DbTransaction,
	email: string,
) {
	const [user] = await database
		.select()
		.from(usersTable)
		.where(eq(usersTable.email, email))
		.limit(1);
	return user;
}

async function findGuestIdByEmail(
	database: typeof db | DbTransaction,
	email: string,
) {
	const [guest] = await database
		.select({ id: usersTable.id })
		.from(usersTable)
		.where(and(eq(usersTable.email, email), eq(usersTable.type, 'GUEST')))
		.limit(1);
	return guest.id;
}

async function addGuest(
	database: typeof db | DbTransaction,
	input: CreateGuestInput,
) {
	const email = input.email.trim().toLowerCase();
	const [guest] = await database
		.insert(usersTable)
		.values({
			name: input.name,
			email: email,
			type: 'GUEST',
		})
		.onConflictDoNothing({ target: usersTable.email })
		.returning({ id: usersTable.id });

	return guest?.id;
}

export async function addOrFindGuest(
	database: typeof db | DbTransaction,
	input: CreateGuestInput,
) {
	const email = input.email.trim().toLowerCase();
	let guestId: number;
	let guestExisted: boolean;

	const newGuestId = await addGuest(database, input);

	if (!newGuestId) {
		guestId = await findGuestIdByEmail(database, email);
		guestExisted = true;
	} else {
		guestExisted = false;
		guestId = newGuestId;
	}

	if (!guestId) {
		throw new Error('This email cannot be used for a guest stay.');
	}

	return { guestId: guestId, guestExisted: guestExisted };
}

export async function hostExists() {
	const [host] = await db
		.select({ id: usersTable.id })
		.from(usersTable)
		.where(eq(usersTable.type, 'HOST'))
		.limit(1);
	return host !== undefined;
}

export async function createHostAccount(
	name: string,
	email: string,
	password: string,
) {
	const passwordHash = await hash(password);

	return db.transaction(async (tx) => {
		if (await hostExists()) return false;

		const [createdHost] = await tx
			.insert(usersTable)
			.values({ name, email, passwordHash, type: 'HOST' })
			.onConflictDoNothing({ target: usersTable.email })
			.returning({ id: usersTable.id });

		return createdHost !== undefined;
	});
}
