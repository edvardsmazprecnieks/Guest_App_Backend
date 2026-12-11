import express, { type Express } from 'express';
import { drizzle } from 'drizzle-orm/node-postgres';
import router from './routes/entities.route.ts';
import cors from 'cors';

const db = drizzle({
	connection: {
		connectionString: process.env.DATABASE_URL!,
	},
});

const app: Express = express();

app.use(
	cors({
		origin: 'http://localhost:5173',
		//	credentials: true,
	}),
);

app.use(express.json());

app.use('/api/states', router);

app.listen(3000, '127.0.0.1', () => {
	console.log('Server running at http://localhost:3000');
});
