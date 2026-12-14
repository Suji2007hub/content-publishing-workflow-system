function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500;
  console.error(err.stack || err.message);
  res.status(status).json({
    message: status === 500 ? 'An unexpected server error occurred' : err.message,
  });
}

module.exports = errorMiddleware;
