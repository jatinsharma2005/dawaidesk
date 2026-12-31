import pino from 'pino';

const level = process.env.NODE_ENV === 'test' ? 'silent' : process.env.LOG_LEVEL ?? 'info';

export const logger = pino({
  level,
  base: { service: 'dawaidesk-api' },
  redact: {
    paths: ['req.headers.cookie', 'req.headers.authorization', 'password', '*.password', 'passwordHash'],
    censor: '[redacted]',
  },
});
