const escapeHtml = (unsafe) => {
    if (typeof unsafe !== 'string') return '';
    return unsafe
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

const registrationEmailTemplate = (firstName, verificationLink) => {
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

const forgotPasswordEmailTemplate = (firstName, resetLink) => {
    return `
        <html>
            <body>
                <h1>Reset Your Password, ${escapeHtml(firstName)}!</h1>
                <p>You have requested to reset your password. Please click the link below to reset it:</p>
                <a href="${escapeHtml(resetLink)}">Reset Password</a>

                <p>${escapeHtml(resetLink)}</p>

                <p>If you did not request a password reset, please ignore this email.</p>
            </body>
        </html>
    `;
};

const passwordChangedEmailTemplate = (firstName) => {
    return `
        <html>
            <body>
                <h1>Password Changed, ${escapeHtml(firstName)}</h1>
                <p>Your account password was just changed.</p>
                <p>If you did not make this change, please reset your password immediately and contact support.</p>
            </body>
        </html>
    `;
};

export {
    registrationEmailTemplate,
    forgotPasswordEmailTemplate,
    passwordChangedEmailTemplate,
};
