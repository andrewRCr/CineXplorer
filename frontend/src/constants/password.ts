const MIN_PASSWORD_LENGTH = 8;
export const PASSWORD_TOO_SHORT = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;

/** counts characters as the server does: `length` would count an emoji as two */
export const isPasswordTooShort = (password: string) =>
    [...password].length < MIN_PASSWORD_LENGTH;
