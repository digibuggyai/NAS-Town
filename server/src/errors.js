const CLIENT_ERRORS = {
  400: 'That request could not be read.',
  413: 'That request is too large.',
  415: 'That request format is not supported.',
};

export function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);
  const message = CLIENT_ERRORS[err?.status];
  if (message) return res.status(err.status).json({ error: message });
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on our side.' });
}
