const prisma = require('../utils/prisma');

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }
  next();
}

async function optionalAuth(req, res, next) {
  if (req.session.userId) {
    try {
      req.user = await prisma.user.findUnique({
        where: { id: req.session.userId }
      });
    } catch (e) {
      console.error('加载用户失败:', e);
    }
  }
  next();
}

module.exports = { requireAuth, optionalAuth };
