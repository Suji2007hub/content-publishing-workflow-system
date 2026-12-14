function getAllowedOrigins({
  nodeEnv = process.env.NODE_ENV,
  corsOrigin = process.env.CORS_ORIGIN,
} = {}) {
  const configuredOrigins = (corsOrigin || (nodeEnv === 'production' ? '' : 'http://localhost:5173'))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (nodeEnv === 'production') {
    if (!configuredOrigins.length) {
      throw new Error('CORS_ORIGIN must include the deployed frontend origin in production');
    }

    for (const origin of configuredOrigins) {
      let parsedOrigin;
      try {
        parsedOrigin = new URL(origin);
      } catch {
        throw new Error('CORS_ORIGIN must contain valid HTTPS origins in production');
      }

      if (parsedOrigin.protocol !== 'https:' || parsedOrigin.origin !== origin) {
        throw new Error('CORS_ORIGIN must contain valid HTTPS origins without paths in production');
      }
    }
  }

  const localDevelopmentOrigins = nodeEnv === 'production'
    ? []
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];

  return [...new Set([...configuredOrigins, ...localDevelopmentOrigins])];
}

module.exports = getAllowedOrigins;
