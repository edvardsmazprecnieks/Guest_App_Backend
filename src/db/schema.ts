import { integer, pgTable, varchar, pgEnum } from "drizzle-orm/pg-core";

export const userTypeEnum = pgEnum('user_type', ['HOST', 'GUEST']);

export const usersTable = pgTable("users", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    email: varchar({ length: 255 }).notNull().unique(),
    password: varchar({ length: 255 }),
    type: userTypeEnum('user_type').notNull().default('GUEST'),
});
