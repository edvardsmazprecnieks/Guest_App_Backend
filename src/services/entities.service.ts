import { haConfig } from '../config/homeassistant.ts';
import { db, type DbTransaction } from '../db/db.ts';
import { entityTable } from '../db/schema.ts';
import { eq } from 'drizzle-orm';

const ALLOWED_ENTITY_TYPES = ['light'] as const;

interface HAEntityState {
	entity_id: string;
	state: string;
	attributes: Record<string, unknown>;
}

export type CreateEntityInput = Pick<
	typeof entityTable.$inferInsert,
	'haEntity'
>;

function formatEntity(entity: HAEntityState) {
	const entityType = entity.entity_id.split('.')[0];
	const template = {
		entityId: entity.entity_id,
		entityType,
		state: entity.state,
		friendlyName: entity.attributes.friendly_name as string | undefined,
	};

	switch (entityType) {
		case 'light':
			return template;
		default:
			return template;
	}
}

export async function getAllowedEntities(
	types: readonly string[] = ALLOWED_ENTITY_TYPES,
) {
	let response: Response;
	try {
		response = await fetch(`${haConfig.url}/api/states`, {
			method: 'GET',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${haConfig.token}`,
			},
			signal: AbortSignal.timeout(10_000),
		});
	} catch (error) {
		console.dir(error, { depth: null });
		throw Error(`Failed to fetch states, ${error}`);
	}

	if (!response.ok) {
		throw new Error(
			`State fetching issue: ${response.status} ${response.statusText}`,
		);
	}

	const states = (await response.json()) as HAEntityState[];

	return states
		.filter((entity) =>
			types.some((type) => entity.entity_id.startsWith(`${type}.`)),
		)
		.map(formatEntity);
}

export async function getEntityByHaId(entityId: string) {
	let response: Response;

	try {
		response = await fetch(`${haConfig.url}/api/states/${entityId}`, {
			method: 'GET',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${haConfig.token}`,
			},
			signal: AbortSignal.timeout(10_000),
		});
	} catch (error) {
		console.dir(error, { depth: null });
		throw Error(`Failed to fetch state of ${entityId}, ${error}`);
	}

	if (response.status === 404) return null;

	if (!response.ok) {
		const errorText = await response.text();
		throw new Error(`HA error (${response.status}): ${errorText}`);
	}

	const entity = (await response.json()) as HAEntityState;
	return formatEntity(entity);
}

export async function setLightState(entityId: string, state: 'on' | 'off') {
	const service = state === 'on' ? 'turn_on' : 'turn_off';

	const response = await fetch(
		`${haConfig.url}/api/services/light/${service}`,
		{
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${haConfig.token}`,
			},
			body: JSON.stringify({ entity_id: entityId }),
			signal: AbortSignal.timeout(10_000),
		},
	);

	if (!response.ok) {
		const errorText = await response.text();
		throw new Error(`HA error (${response.status}): ${errorText}`);
	}

	return await response.json();
}

export async function findDeviceByEntityName(
	database: typeof db | DbTransaction,
	entityName: string,
) {
	return database
		.select()
		.from(entityTable)
		.where(eq(entityTable.haEntity, entityName))
		.limit(1);
}

export async function addEntity(
	database: typeof db | DbTransaction,
	input: CreateEntityInput,
) {
	const entityData = await getEntityByHaId(input.haEntity);

	if (!entityData) {
		throw new Error('Entity not found');
	}

	const type = ALLOWED_ENTITY_TYPES.find(
		(type) => type === entityData.entityType,
	);

	if (!type) throw new Error('Entity is not in allowed type list');

	const [entity] = await database
		.insert(entityTable)
		.values({
			name: entityData.friendlyName ?? entityData.entityId,
			haEntity: entityData.entityId,
			type,
		})
		.returning({ id: entityTable.id });

	return entity.id;
}

export async function addMultipleEntities(
	database: typeof db | DbTransaction,
	inputs: CreateEntityInput[],
) {
	if (inputs.length === 0) return [];

	const rows = await Promise.all(
		inputs.map(async (input) => {
			const entityData = await getEntityByHaId(input.haEntity);

			if (!entityData) {
				throw new Error('Entity not found');
			}

			const type = ALLOWED_ENTITY_TYPES.find(
				(type) => type === entityData.entityType,
			);

			if (!type) throw new Error('Entity is not in allowed type list');

			return {
				name: entityData.friendlyName ?? entityData.entityId,
				haEntity: entityData.entityId,
				type,
			};
		}),
	);

	const entities = await database
		.insert(entityTable)
		.values(rows)
		.returning({ id: entityTable.id });

	return entities.map(({ id }) => id);
}
