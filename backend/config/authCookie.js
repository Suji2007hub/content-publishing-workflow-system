const AUTH_COOKIE_NAME = 'access_token';
const AUTH_TOKEN_TTL_SECONDS = 12 * 60 * 60;
const AUTH_COOKIE_MAX_AGE_MS = AUTH_TOKEN_TTL_SECONDS * 1000;
const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();

if (!['strict', 'lax', 'none'].includes(sameSite)) {
  throw new Error('COOKIE_SAME_SITE must be strict, lax, or none');
}

const authCookieOptions = Object.freeze({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
  sameSite,
  path: '/api',
});

module.exports = {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_MAX_AGE_MS,
  AUTH_TOKEN_TTL_SECONDS,
  authCookieOptions,
};
