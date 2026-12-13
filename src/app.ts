import express, { type Express } from 'express';
import entitiesRouter from './routes/entities.route.ts';
import stayRouter from './routes/stays.route.ts';
import cors from 'cors';
import instructionsRouter from './routes/instructions.route.ts';

const app: Express = express();

app.use(
	cors({
		origin: 'http://localhost:5173',
		//	credentials: true,
	}),
);

app.use(express.json());

app.use('/api/states', entitiesRouter);
app.use('/api/stays', stayRouter);
app.use('/api/instructions', instructionsRouter);

app.listen(3000, '127.0.0.1', () => {
	console.log('Server running at http://localhost:3000');
});
