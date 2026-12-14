import nodemailer from 'nodemailer';
import { codeExpiryTimeMinutes } from '../services/auth.service.ts';

const implicitTLS = Number(process.env.SMTP_PORT) === 465;

const transporter = nodemailer.createTransport({
	host: process.env.SMTP_HOST,
	port: process.env.SMTP_PORT,
	secure: implicitTLS,
	requireTLS: !implicitTLS,
	auth: {
		user: process.env.SMTP_USER,
		pass: process.env.SMTP_PASSWORD,
	},
	connectionTimeout: 5000,
	greetingTimeout: 5000,
	socketTimeout: 10000,
});

export async function sendCode(to: string, code: string): Promise<void> {
	try {
		await transporter.verify();
		const info = await transporter.sendMail({
			from: process.env.MAIL_FROM,
			to,
			subject: 'GuestAccess sign-in code',
			text: [
				`Your sign-in code: ${code}`,
				`The code is valid for ${codeExpiryTimeMinutes} minutes after receiving.`,
				'',
				'If you did not request this code, you can ignore this e-mail.',
			].join('\n'),
		});
	} catch (error) {
		const smtp = error as {
			code?: string;
			command?: string;
			responseCode?: number;
			response?: string;
		};

		console.error('Login email SMTP failure', {
			code: smtp.code,
			command: smtp.command,
			responseCode: smtp.responseCode,
			response: smtp.response,
		});

		throw error; // Preserve the mailer's existing error handling.
	}
}
