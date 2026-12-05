export function requireLogin(req, res, next) {
  const userId = req.session && req.session.userId;

  if (!userId) {
    return res.status(401).json({
      status: 'unauthorized',
      message: 'Please log in first.',
    });
  }

  req.userId = Number(userId);
  next();
}