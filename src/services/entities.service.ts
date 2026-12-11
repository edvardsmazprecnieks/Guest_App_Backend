import { haConfig } from '../config/homeassistant.ts';

const ALLOWED_ENTITY_TYPES = ['light'] as const;

interface HAEntityState {
	entity_id: string;
	state: string;
	attributes: Record<string, unknown>;
}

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

export async function getAllowedStates(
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
