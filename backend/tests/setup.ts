process.env.NODE_ENV = 'test';
const workerId = process.env.VITEST_POOL_ID ?? '1';
process.env.MONGODB_URI ??= `mongodb://localhost:27017/roma_test_${workerId}`;
process.env.CLIENT_URL ??= 'http://localhost:5173';
process.env.CORS_ORIGINS ??= 'http://localhost:5173';

// Non-secret, deterministic test-only values (never reused outside tests).
process.env.JWT_ACCESS_SECRET = 'test_access_secret_0123456789abcdef0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_fedcba9876543210fedcba9876543210';
process.env.SETUP_TOKEN = 'test_setup_token_0123456789abcdef0123456789abcdef';
process.env.ACCESS_TOKEN_TTL = '15m';
process.env.REFRESH_TOKEN_TTL_DAYS = '7';
