import { drizzle } from 'drizzle-orm/node-postgres';

const database_url = process.env.DATABASE_URL;

if (!database_url) {
	throw new Error('Database url is not set / is missing');
}

export const db = drizzle({
	connection: {
		connectionString: database_url,
	},
});
