import {
	createHash,
	createHmac,
	randomBytes,
	randomInt,
	timingSafeEqual,
} from 'node:crypto';

export const newCode = () => String(randomInt(0, 1000000)).padStart(6, '0');

export const newSessionToken = () => randomBytes(32).toString('base64url');

export const hashToken = (token: string) =>
	createHash('sha256').update(token).digest('hex');

const rawSecret = process.env.OTP_SECRET;

if (!rawSecret) {
	throw new Error('OTP_SECRET is missing');
}

const otpSecret = Buffer.from(rawSecret, 'base64');

export const codeMac = (id: string, code: string) =>
	createHmac('sha256', otpSecret)
		.update(`otp\0${id}:${code}`)
		.digest()
		.toString('hex');

export function matchesCode(id: string, code: string, stored: string) {
	if (!/^[0-9a-f]{64}$/.test(stored) || stored.length !== 64) {
		return false;
	}
	return timingSafeEqual(
		createHmac('sha256', otpSecret).update(`otp\0${id}:${code}`).digest(),
		Buffer.from(stored, 'hex'),
	);
}

export const rateKey = (key: string) =>
	createHmac('sha256', otpSecret)
		.update(`rate-limit\0${key}`)
		.digest()
		.toString('hex');
