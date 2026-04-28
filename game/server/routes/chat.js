/**
 * 对话 API
 */

const express = require('express');
const router = express.Router();
const mentor = require('../dialogs/mentor');
const assistant = require('../dialogs/assistant');
const { generateDynamicQuote } = require('../dialogs/dynamic-npc');

/**
 * GET /api/chat/npc/dynamic - 获取动态 NPC 对话
 */
router.get('/npc/dynamic', async (req, res) => {
  const npcId = req.query.npcId || 'mentor';
  const avatarMap = {
    'mentor': '👨',
    'profit-trader': '🤑',
    'loss-trader': '😭'
  };

  const content = await generateDynamicQuote(npcId);
  res.json({
    success: true,
    data: {
      avatar: avatarMap[npcId] || '👤',
      content: content
    }
  });
});

/**
 * POST /api/chat/mentor - 获取老王导师对话
 */
router.post('/mentor', (req, res) => {
  const { type, data } = req.body;

  let response;

  switch (type) {
    case 'welcome':
      response = mentor.mentorDialogs.welcome;
      break;

    case 'taskIntro':
      response = mentor.generateTaskIntro(
        data.taskName,
        data.taskDesc,
        data.chapter
      );
      break;

    case 'taskComplete':
      response = mentor.generateTaskComplete(data.taskName);
      break;

    case 'taskDetail':
      response = {
        avatar: '👨',
        content: mentor.mentorDialogs.taskDetail.content
          .replace('{taskName}', data.taskName)
          .replace('{detailDesc}', data.detailDesc),
        buttons: mentor.mentorDialogs.taskDetail.buttons
      };
      break;

    case 'randomQuote':
      response = {
        avatar: '👨',
        content: mentor.getRandomQuote()
      };
      break;

    case 'marketChange':
      response = mentor.generateMarketChange(data.variety, data.change);
      break;

    case 'bankruptcy':
      response = mentor.mentorDialogs.bankruptcy;
      break;

    default:
      response = mentor.mentorDialogs.welcome;
  }

  res.json({ success: true, data: response });
});

/**
 * POST /api/chat/assistant - 获取AI助手响应
 */
router.post('/assistant', async (req, res) => {
  const { userInput, context } = req.body;

  try {
    const response = await assistant.generateResponse(userInput, context);
    res.json({ success: true, data: response });
  } catch (error) {
    console.error('[AI助手] 响应生成失败:', error);
    res.json({
      success: true,
      data: {
        content: '抱歉，我遇到了一些问题。请稍后再试。',
        source: 'error'
      }
    });
  }
});

/**
 * GET /api/chat/assistant/capabilities - 获取AI助手功能列表
 */
router.get('/assistant/capabilities', (req, res) => {
  res.json({
    success: true,
    data: {
      capabilities: assistant.assistantResponses.capabilities
    }
  });
});

module.exports = router;