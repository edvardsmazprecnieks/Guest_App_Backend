import { sql } from 'drizzle-orm';
import {
	integer,
	pgTable,
	varchar,
	pgEnum,
	timestamp,
	boolean,
	text,
	primaryKey,
	check,
	numeric,
} from 'drizzle-orm/pg-core';

export const userTypeEnum = pgEnum('user_type', ['HOST', 'GUEST']);

export const usersTable = pgTable('users', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	name: varchar({ length: 255 }).notNull(),
	email: varchar({ length: 255 }).notNull().unique(),
	password: varchar({ length: 255 }),
	type: userTypeEnum('user_type').notNull().default('GUEST'),
});

export const staysTable = pgTable(
	'stays',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		userId: integer()
			.notNull()
			.references(() => usersTable.id),
		arrivalTime: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
		departureTime: timestamp({
			withTimezone: true,
			mode: 'date',
		}).notNull(),
		accessAllowed: boolean().notNull().default(true),
		instructionsId: integer().references(() => instructionsTable.id),
	},
	(table) => [
		check(
			'stay_date_limit',
			sql`
				${table.arrivalTime} < ${table.departureTime}
			`,
		),
	],
);

export const entityTypeEnum = pgEnum('entity_type', [
	'Thermostat',
	'Light',
	'Boolean',
]);

export const entityTable = pgTable('entity', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	name: varchar({ length: 255 }).notNull(),
	haEntity: varchar({ length: 255 }).notNull().unique(),
	type: entityTypeEnum('entity_type').notNull(),
});

export const entityStayTable = pgTable(
	'entity_stay',
	{
		entityId: integer()
			.notNull()
			.references(() => entityTable.id),
		stayId: integer()
			.notNull()
			.references(() => staysTable.id),
		thermostatMinLimit: numeric({ precision: 4, scale: 1 }),
		thermostatMaxLimit: numeric({ precision: 4, scale: 1 }),
	},
	(table) => [
		primaryKey({ columns: [table.entityId, table.stayId] }),
		check(
			'thermostat_limits',
			sql`
				${table.thermostatMinLimit} IS NULL
				OR ${table.thermostatMaxLimit} IS NULL
				OR ${table.thermostatMinLimit} < ${table.thermostatMaxLimit}
			`,
		),
	],
);

export const instructionsTable = pgTable('instructions', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	name: varchar({ length: 255 }).notNull().unique(),
	instructions: text(),
	wifiName: varchar({ length: 255 }),
	wifiPassword: varchar({ length: 255 }),
});

export const auditLogTable = pgTable('audit_log', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	entityId: integer()
		.notNull()
		.references(() => entityTable.id),
	guestId: integer()
		.notNull()
		.references(() => usersTable.id),
	result: boolean().notNull(),
	action: varchar({ length: 255 }).notNull(),
	timestamp: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
});
