import express, { type Express, type Request, type Response } from 'express';
import { drizzle } from 'drizzle-orm/node-postgres';

const db = drizzle({
  connection: {
    connectionString: process.env.DATABASE_URL!
  }
});

const app: Express = express();

app.get('/', (req: Request, res: Response) => {
    res.send('Hello World!');
});

const haUrl = process.env.HA_URL;
const haToken = process.env.HA_TOKEN;

if (!haUrl || !haToken) {
    throw new Error("Home Assistant url and token must be set in env file!");
}

const haApiUrl = new URL("/api/", haUrl);

app.get("/api/homeassistant/status", async (_req, res) => {
    try {
        const response = await fetch(haApiUrl, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${haToken}`,
                "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(10_000),
        });

        if (!response.ok) {
            console.error(
                "Home Assistant returned an error:",
                response.status,
            );

            res.status(502).json({
                error: "Home Assistant API request failed",
                upstreamStatus: response.status,
            });
            return;
        }

        const data: unknown = await response.json();

        res.json(data);
    } catch (error) {
        console.error("Home Assistant request failed:", error);

        res.status(502).json({
            error: "Could not retrieve Home Assistant API status",
        });
    }
});

import { eq } from 'drizzle-orm';
import { usersTable } from './db/schema.ts';

async function main() {
    const user: typeof usersTable.$inferInsert = {
        name: 'John',
        email: 'john@example.com',
    };

    await db.insert(usersTable).values(user);
    console.log('New user created!')

    const users = await db.select().from(usersTable);
    console.log('Getting all users from the database: ', users)

    await db.delete(usersTable).where(eq(usersTable.email, user.email));
    console.log('User deleted!')
}


app.get('/db/', (req: Request, res: Response) => {
    main();
    res.send('Call made successfully!');
});


app.listen(3000, "127.0.0.1", () => {
    console.log("Server running at http://localhost:3000");
});