function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let status = err.statusCode || err.status;
  let message = err.message;

  if (err.code === 11000) {
    status = 409;
    message = 'A record with the same unique value already exists';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Request validation failed';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'A request value is invalid';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Invalid or expired token';
  }

  if (!Number.isInteger(status) || status < 400 || status >= 600) {
    status = 500;
  }
  if (status === 500) {
    message = 'An unexpected server error occurred';
    console.error(err.stack || err.message);
  }

  res.status(status).json({
    message: message || 'Request failed',
  });
}

module.exports = errorMiddleware;
