import 'dotenv/config';

// Fail fast: a missing setting should stop the app at startup,
// not cause a confusing error later.
function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`Missing environment variable: ${name}`);
    return value;
}

const isTest = process.env.NODE_ENV === 'test'; // Jest sets this automatically

export const config = {
    isTest,
    port: Number(process.env.PORT ?? 3000),
    // Tests use a separate database so they can never touch development data.
    databaseUrl: required(isTest ? 'TEST_DATABASE_URL' : 'DATABASE_URL'),
    // Higher cost = slower hashing = harder to brute-force. Tests use the minimum so they stay fast.
    bcryptRounds: isTest ? 4 : 10,
    jwtSecret: required('JWT_SECRET'),
    jwtExpiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS ?? 3600),
};