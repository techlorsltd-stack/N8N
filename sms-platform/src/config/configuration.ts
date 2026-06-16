/**
 * Centralised, typed configuration loaded from environment variables.
 * Consumed via Nest's ConfigService (e.g. config.get('telnyx.apiKey')).
 */
export default () => ({
  env: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  apiPrefix: process.env.API_PREFIX ?? 'api',

  database: {
    url: process.env.DATABASE_URL ?? 'postgres://sms:sms@localhost:5432/sms_platform',
    ssl: process.env.DATABASE_SSL === 'true',
  },

  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  telnyx: {
    apiKey: process.env.TELNYX_API_KEY ?? '',
    baseUrl: process.env.TELNYX_API_BASE_URL ?? 'https://api.telnyx.com/v2',
    messagingProfileId: process.env.TELNYX_MESSAGING_PROFILE_ID || undefined,
    defaultFrom: process.env.TELNYX_DEFAULT_FROM ?? '',
    publicKey: process.env.TELNYX_PUBLIC_KEY ?? '',
  },

  delivery: {
    rateLimitPerSecond: parseFloat(process.env.SMS_RATE_LIMIT_PER_SECOND ?? '1'),
    sendConcurrency: parseInt(process.env.SMS_SEND_CONCURRENCY ?? '10', 10),
    maxRetries: parseInt(process.env.SMS_MAX_RETRIES ?? '3', 10),
  },
});
