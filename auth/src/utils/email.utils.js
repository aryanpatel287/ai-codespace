const registrationEmailTemplate = (firstName, verificationLink) => {
    const escapeHtml = (unsafe) => {
        if (typeof unsafe !== 'string') return '';
        return unsafe
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    };

    return `
        <html>
            <body>
                <h1>Welcome to Our Service, ${escapeHtml(firstName)}!</h1>
                <p>Thank you for registering. Please verify your email address by clicking the link below:</p>
                <a href="${escapeHtml(verificationLink)}">Verify Email</a>

                <p>${escapeHtml(verificationLink)}</p>

                <p>If you did not register for our service, please ignore this email.</p>
            </body>
        </html>
    `;
};

export { registrationEmailTemplate };
