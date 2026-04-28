const express = require('express');
const bcrypt = require('bcrypt');
const { randomBytes } = require('crypto');
const prisma = require('../utils/prisma');

const router = express.Router();

function toPublicUser(user, isGuest = false) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    position: user.position,
    level: user.level,
    experience: user.experience,
    virtualMoney: user.money,
    skillPoints: user.skillPoints,
    isGuest
  };
}

function bindSession(req, user, { isGuest = false } = {}) {
  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.isGuest = isGuest;
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

function createGuestUsername() {
  const suffix = randomBytes(3).toString('hex');
  return `guest_${Date.now().toString(36)}_${suffix}`;
}

async function createGuestUserWithRetry(maxAttempts = 5) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const username = createGuestUsername();
    try {
      const user = await prisma.user.create({
        data: {
          username,
          password: '',
          nickname: '学徒'
        }
      });
      return user;
    } catch (error) {
      if (error?.code !== 'P2002') {
        throw error;
      }
    }
  }

  throw new Error('无法创建游客账号，请稍后重试');
}

// 注册
router.post('/register', async (req, res) => {
  try {
    const { username, password, nickname } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: '密码长度不能少于6位' });
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing && existing.id !== req.session.userId) {
      return res.status(400).json({ error: '用户名已存在' });
    }

    if (existing && existing.id === req.session.userId && existing.password) {
      const valid = await bcrypt.compare(password, existing.password);
      if (!valid) {
        return res.status(400).json({ error: '用户名已存在' });
      }
      await regenerateSession(req);
      bindSession(req, existing, { isGuest: false });
      return res.json({
        success: true,
        replayed: true,
        upgradedFromGuest: false,
        user: toPublicUser(existing, false)
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const isGuestUpgrade = Boolean(req.session.userId && req.session.isGuest);

    let user;
    let replayed = false;
    if (isGuestUpgrade) {
      const current = await prisma.user.findUnique({ where: { id: req.session.userId } });
      if (!current) {
        req.session.destroy(() => {});
        return res.status(401).json({ error: '登录状态已失效，请重新进入' });
      }

      if (current.password) {
        const valid = await bcrypt.compare(password, current.password);
        if (!valid) {
          return res.status(400).json({ error: '用户名已存在' });
        }
        user = current;
        replayed = true;
      } else {
        const attempt = await prisma.user.updateMany({
          where: {
            id: current.id,
            password: ''
          },
          data: {
            username,
            password: hashedPassword,
            nickname: nickname || username,
            lastLoginAt: new Date()
          }
        });

        if (attempt.count === 0) {
          const upgraded = await prisma.user.findUnique({ where: { id: current.id } });
          if (!upgraded || !upgraded.password) {
            return res.status(409).json({ error: '注册冲突，请重试' });
          }
          const valid = await bcrypt.compare(password, upgraded.password);
          if (!valid) {
            return res.status(400).json({ error: '用户名已存在' });
          }
          user = upgraded;
          replayed = true;
        } else {
          user = await prisma.user.findUnique({ where: { id: current.id } });
        }
      }
    } else {
      user = await prisma.user.create({
        data: {
          username,
          password: hashedPassword,
          nickname: nickname || username
        }
      });
    }

    await regenerateSession(req);
    bindSession(req, user, { isGuest: false });

    res.json({
      success: true,
      replayed,
      upgradedFromGuest: isGuestUpgrade,
      user: toPublicUser(user, false)
    });
  } catch (error) {
    console.error('注册失败:', error);
    res.status(500).json({ error: '注册失败' });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    if (!user.password) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    await regenerateSession(req);
    bindSession(req, user, { isGuest: false });

    res.json({
      success: true,
      user: toPublicUser(user, false)
    });
  } catch (error) {
    console.error('登录失败:', error);
    res.status(500).json({ error: '登录失败' });
  }
});

// 游客登录（显式创建）
router.post('/guest', async (req, res) => {
  try {
    if (req.session.userId) {
      const existingUser = await prisma.user.findUnique({
        where: { id: req.session.userId }
      });

      if (existingUser) {
        return res.json({
          success: true,
          isNew: false,
          user: toPublicUser(existingUser, Boolean(req.session.isGuest))
        });
      }
    }

    const user = await createGuestUserWithRetry();
    await regenerateSession(req);
    bindSession(req, user, { isGuest: true });

    res.json({
      success: true,
      isNew: true,
      user: toPublicUser(user, true)
    });
  } catch (error) {
    console.error('游客登录失败:', error);
    res.status(500).json({ error: '游客登录失败' });
  }
});

// 登出
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: '登出失败' });
    }
    res.clearCookie('quant.sid');
    res.json({ success: true });
  });
});

// 获取当前用户
router.get('/me', async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: '未登录' });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.session.userId }
    });

    if (!user) {
      return res.status(401).json({ error: '用户不存在' });
    }

    res.json({
      success: true,
      user: toPublicUser(user, Boolean(req.session.isGuest))
    });
  } catch (error) {
    console.error('获取用户失败:', error);
    res.status(500).json({ error: '获取用户失败' });
  }
});

module.exports = router;
