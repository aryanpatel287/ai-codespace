import { google } from 'googleapis';
import env from '../config/env.config.js';

let gmail;

function getGmailClient() {
    if (gmail) return gmail;

    const oauth2Client = new google.auth.OAuth2(env.GMAIL_CLIENT_ID, env.GMAIL_CLIENT_SECRET);
    oauth2Client.setCredentials({ refresh_token: env.GMAIL_REFRESH_TOKEN });

    gmail = google.gmail({
        version: 'v1',
        auth: oauth2Client,
    });

    return gmail;
}

function sanitizeHeader(value) {
    return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

export const sendEmailUsingGmailAPI = async ({ to, subject, html, text }) => {
    if (!env.GOOGLE_USER) {
        throw new Error('GOOGLE_USER is required to send emails via Gmail API');
    }

    const client = getGmailClient();
    const cleanTo = sanitizeHeader(to);
    const cleanSubject = sanitizeHeader(subject);
    const contentType = html ? 'text/html; charset=UTF-8' : 'text/plain; charset=UTF-8';

    const message = [
        `From: ${sanitizeHeader(env.GOOGLE_USER)}`,
        `To: ${cleanTo}`,
        `Content-Type: ${contentType}`,
        'MIME-Version: 1.0',
        `Subject: ${cleanSubject}`,
        '',
        html || text || '',
    ].join('\n');

    const encodedMessage = Buffer.from(message).toString('base64url');

    const response = await client.users.messages.send({
        userId: 'me',
        requestBody: { raw: encodedMessage },
    });

    return {
        success: true,
        messageId: response.data.id,
        message: `email sent successfully to ${cleanTo}`,
    };
};
