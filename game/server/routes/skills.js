/**
 * 技能 API
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { requireAuth } = require('../middleware/auth');
const { SKILLS_DATA, LEVEL_ORDER, LEVEL_NAMES } = require('../data/skills');

function getSkill(branch, skillId) {
  return SKILLS_DATA[branch]?.skills?.find((skill) => skill.id === skillId) || null;
}

function checkRequirements(skill, user, unlockedSkillIds, completedQuestIds) {
  const req = skill?.requirement || {};

  if (Array.isArray(req.skills) && req.skills.some((skillId) => !unlockedSkillIds.has(skillId))) {
    return { ok: false, error: '前置技能未解锁' };
  }

  if (Array.isArray(req.tasks) && req.tasks.some((questId) => !completedQuestIds.has(questId))) {
    return { ok: false, error: '前置任务未完成' };
  }

  if (Number.isFinite(req.exp) && Number(user.experience || 0) < req.exp) {
    return { ok: false, error: '经验值不足' };
  }

  if (Number(user.skillPoints || 0) < 1) {
    return { ok: false, error: '技能点不足' };
  }

  return { ok: true };
}

/**
 * GET /api/skills - 获取所有技能定义
 */
router.get('/', (req, res) => {
  res.json({
    success: true,
    data: SKILLS_DATA
  });
});

/**
 * GET /api/skills/:branch - 获取某流派技能详情
 */
router.get('/:branch', (req, res) => {
  const branch = req.params.branch;
  const data = SKILLS_DATA[branch];

  if (!data) {
    return res.status(404).json({ error: '流派不存在' });
  }

  res.json({
    success: true,
    data: {
      branch,
      ...data,
      levelOrder: LEVEL_ORDER,
      levelNames: LEVEL_NAMES
    }
  });
});

router.post('/unlock', requireAuth, async (req, res) => {
  const { branch, skillId } = req.body || {};
  const skill = getSkill(branch, skillId);

  if (!skill) {
    return res.status(404).json({ error: '技能不存在' });
  }

  const userId = req.session?.userId;

  try {
    const [user, userSkills, progress] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.userSkill.findMany({ where: { userId } }),
      prisma.userProgress.findUnique({ where: { userId } })
    ]);

    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    const unlockedSkillIds = new Set(
      userSkills.filter((item) => item.unlocked).map((item) => item.skillId)
    );
    if (unlockedSkillIds.has(skillId)) {
      return res.json({ success: true, data: { branch, skillId, alreadyUnlocked: true } });
    }

    const completedQuestIds = new Set(
      Object.entries(progress?.questProgress || {})
        .filter(([, value]) => value?.completed === true)
        .map(([questId]) => questId)
    );

    const requirementCheck = checkRequirements(skill, user, unlockedSkillIds, completedQuestIds);
    if (!requirementCheck.ok) {
      return res.status(400).json({ error: requirementCheck.error });
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { skillPoints: Number(user.skillPoints || 0) - 1 }
      });

      await tx.userSkill.upsert({
        where: {
          userId_skillId: { userId, skillId }
        },
        update: {
          branch,
          level: skill.level,
          unlocked: true,
          unlockedAt: new Date()
        },
        create: {
          userId,
          skillId,
          branch,
          level: skill.level,
          unlocked: true,
          unlockedAt: new Date()
        }
      });
    });

    res.json({
      success: true,
      data: { branch, skillId }
    });
  } catch (error) {
    console.error('解锁技能失败:', error);
    res.status(500).json({ error: '解锁技能失败' });
  }
});

module.exports = router;
