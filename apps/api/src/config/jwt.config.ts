import { registerAs } from '@nestjs/config';

/**
 * In production a missing (or dev-default) JWT secret must stop the API
 * from booting: the dev fallbacks are public in the repository, so running
 * with them would let anyone forge customer and admin tokens.
 */
function requiredSecret(name: string, devFallback: string): string {
  const value = process.env[name]?.trim();

  if (value && !value.startsWith('dev_')) {
    return value;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `${name} must be set to a strong secret in production (missing or dev default found).`,
    );
  }

  return value ?? devFallback;
}

export default registerAs('jwt', () => ({
  secret: requiredSecret('JWT_SECRET', 'dev_jwt_secret_replace_in_production'),
  expiresIn: process.env.JWT_EXPIRES_IN ?? '15m',
  refreshSecret: requiredSecret(
    'JWT_REFRESH_SECRET',
    'dev_jwt_refresh_secret_replace_in_production',
  ),
  refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
  adminSecret: requiredSecret(
    'ADMIN_JWT_SECRET',
    'dev_admin_jwt_secret_replace_in_production',
  ),
  adminExpiresIn: process.env.ADMIN_JWT_EXPIRES_IN ?? '8h',
  adminRefreshSecret: requiredSecret(
    'ADMIN_JWT_REFRESH_SECRET',
    'dev_admin_jwt_refresh_secret_replace_in_production',
  ),
  adminRefreshExpiresIn: process.env.ADMIN_JWT_REFRESH_EXPIRES_IN ?? '7d',
}));
