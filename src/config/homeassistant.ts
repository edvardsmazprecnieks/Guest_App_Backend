const haUrl = process.env.HA_URL;
const haToken = process.env.HA_TOKEN;

if (!haUrl || !haToken) {
    throw new Error('Home Assistant url and token must be set in env!');
}

export const haConfig = {
    url: haUrl,
    token: haToken,
};