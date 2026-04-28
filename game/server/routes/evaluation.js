const express = require('express');
const router = express.Router();

// DeepSeek API配置
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// AI评分接口
router.post('/grade', async (req, res) => {
  try {
    const { questId, questType, question, playerAnswer, keyConcepts, sampleAnswer } = req.body;

    if (!playerAnswer || playerAnswer.trim().length === 0) {
      return res.json({
        success: true,
        data: {
          score: 0,
          grade: 'D',
          coveredConcepts: [],
          missingConcepts: keyConcepts || [],
          comment: '这...你啥都没写啊？重来重来，别偷懒。'
        }
      });
    }

    // 构建评分提示词
    const systemPrompt = buildGradingPrompt(questType);
    const userPrompt = buildUserPrompt(questType, question, playerAnswer, keyConcepts, sampleAnswer);

    // 调用DeepSeek API
    const evaluation = await callDeepSeekAPI(systemPrompt, userPrompt);

    res.json({
      success: true,
      data: evaluation
    });
  } catch (error) {
    console.error('AI评分失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 综合评分（毕业考等）
router.post('/grade-interview', async (req, res) => {
  try {
    const { questId, questions, answers } = req.body;

    if (!answers || answers.length === 0) {
      return res.json({
        success: true,
        data: {
          questionScores: [],
          totalScore: 0,
          grade: 'D',
          comment: '这...你啥都没答啊？重来重来。',
          canPromote: false
        }
      });
    }

    // 构建综合评分提示词
    const systemPrompt = `你是一位期货市场老手"老王"，说话风格江湖调侃，幽默但有经验。你是面试官，要综合评估学员的回答。

评分标准：
- 概念覆盖：是否覆盖关键答案点（60%以上）
- 表述准确：理解是否正确
- 举例能力：是否举出实际例子
- 学习态度：是否认真回答（不是敷衍）

返回JSON格式：
{
  "questionScores": [每个问题的得分0-100],
  "totalScore": 总平均分,
  "grade": "S/A/B/C/D",
  "comment": "老王的综合点评",
  "canPromote": true/false
}`;

    let questionsText = '';
    questions.forEach((q, i) => {
      questionsText += `\n问题${i + 1}：${q.question}\n关键概念：${q.keyConcepts?.join('、') || '无'}\n玩家回答：${answers[i] || '未回答'}\n`;
    });

    const userPrompt = `请评估以下面试回答：

${questionsText}

请给出每个问题的分数和综合评价。`;

    const evaluation = await callDeepSeekAPI(systemPrompt, userPrompt);

    res.json({
      success: true,
      data: evaluation
    });
  } catch (error) {
    console.error('综合评分失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 交易操作评分
router.post('/grade-trading', async (req, res) => {
  try {
    const { questId, operation, expectedResult, actualResult } = req.body;

    // 交易操作评分逻辑
    let score = 0;
    let feedback = [];

    // 检查操作是否正确
    if (operation.direction === expectedResult.direction) {
      score += 30;
      feedback.push('方向正确');
    } else {
      feedback.push('方向错误');
    }

    if (operation.quantity === expectedResult.quantity) {
      score += 30;
      feedback.push('数量正确');
    } else {
      feedback.push('数量不对');
    }

    // 检查价格是否合理（当前价位±2%）
    const priceRange = expectedResult.price * 0.02;
    if (Math.abs(operation.price - expectedResult.price) <= priceRange) {
      score += 40;
      feedback.push('时机不错');
    } else {
      score += 20;
      feedback.push('时机一般');
    }

    const grade = getGrade(score);
    const comment = getTradingComment(grade, feedback);

    res.json({
      success: true,
      data: {
        score,
        grade,
        feedback,
        comment
      }
    });
  } catch (error) {
    console.error('交易评分失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 分析报告评分
router.post('/grade-analysis', async (req, res) => {
  try {
    const { questId, report, chartData } = req.body;

    if (!report || report.trim().length < 50) {
      return res.json({
        success: true,
        data: {
          score: 30,
          grade: 'D',
          comment: '分析报告太短了，得多写点。别敷衍！',
          dimensions: {
            dataReference: 0,
            logicReasoning: 20,
            conclusionQuality: 10
          }
        }
      });
    }

    const systemPrompt = `你是一位期货市场老手"老王"，说话风格江湖调侃。

评估学员的分析报告，从以下维度打分（各0-100）：
1. 数据引用：是否引用具体价格数据
2. 逻辑推理：分析过程是否合理
3. 结论质量：结论是否有说服力

返回JSON格式：
{
  "dimensions": {"dataReference": X, "logicReasoning": Y, "conclusionQuality": Z},
  "score": 平均分,
  "grade": "S/A/B/C/D",
  "comment": "老王点评"
}`;

    const userPrompt = `学员分析报告：\n${report}\n\n请评估这份报告。`;

    const evaluation = await callDeepSeekAPI(systemPrompt, userPrompt);

    res.json({
      success: true,
      data: evaluation
    });
  } catch (error) {
    console.error('分析评分失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 剧情探索评分
router.post('/grade-story', async (req, res) => {
  try {
    const { questId, scenes, choices } = req.body;

    // 统计正确选择数量
    let correctCount = 0;
    let totalChoices = 0;

    scenes.forEach((scene, sceneIndex) => {
      const sceneChoices = choices[sceneIndex] || [];
      sceneChoices.forEach((choice, choiceIndex) => {
        totalChoices++;
        if (scene.choices[choiceIndex]?.correct) {
          correctCount++;
        }
      });
    });

    const score = totalChoices > 0 ? Math.round((correctCount / totalChoices) * 100) : 0;
    const grade = getGrade(score);

    const comments = {
      'S': '完美！每个选择都恰到好处，悟性很高啊。',
      'A': '不错不错，大部分选择都很明智。',
      'B': '还行，有些选择差点意思，再想想。',
      'C': '勉强过关，有些地方没想明白。',
      'D': '这...还得再带你走一遍。'
    };

    res.json({
      success: true,
      data: {
        score,
        grade,
        correctChoices: correctCount,
        totalChoices,
        comment: comments[grade]
      }
    });
  } catch (error) {
    console.error('剧情评分失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 辅助函数

function buildGradingPrompt(questType) {
  const basePrompt = `你是一位期货市场老手"老王"，说话风格江湖调侃，幽默但有经验。你要评估学员的回答是否正确理解了期货相关知识。

评分标准（总分100）：
- 概念覆盖率（40分）：回答是否包含核心概念
- 表述准确度（30分）：理解是否正确
- 举例能力（30分）：能否举出实际例子

评分等级：
- S级（≥90分）：完美理解，概念清晰，举例恰当
- A级（70-89分）：理解正确，有个别遗漏
- B级（60-69分）：基本理解，但有明显不足
- C级（50-59分）：理解有偏差，需要加强
- D级（<50分）：概念不清，需要重新学习`;

  return basePrompt;
}

function buildUserPrompt(questType, question, playerAnswer, keyConcepts, sampleAnswer) {
  return `问题：${question}

关键概念：${keyConcepts?.join('、') || '无特定要求'}

参考答案：${sampleAnswer || '无'}

学员回答：${playerAnswer}

请评估学员的回答，返回JSON格式：
{
  "score": 0-100,
  "coveredConcepts": ["学员提到的概念"],
  "missingConcepts": ["学员遗漏的概念"],
  "comment": "老王点评（江湖调侃风格，50字以内）",
  "grade": "S/A/B/C/D"
}`;
}

async function callDeepSeekAPI(systemPrompt, userPrompt) {
  // 如果没有API密钥，返回模拟评分
  if (!DEEPSEEK_API_KEY) {
    return getMockEvaluation(userPrompt);
  }

  try {
    const response = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 500
      })
    });

    if (!response.ok) {
      throw new Error(`API请求失败: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content || '';

    // 尝试解析JSON
    try {
      return JSON.parse(content);
    } catch {
      // 如果不是有效JSON，返回默认评分
      return {
        score: 70,
        grade: 'B',
        comment: content.slice(0, 100),
        coveredConcepts: [],
        missingConcepts: []
      };
    }
  } catch (error) {
    console.error('DeepSeek API调用失败:', error);
    return getMockEvaluation(userPrompt);
  }
}

function getMockEvaluation(userPrompt) {
  // 模拟评分（当API不可用时）
  const hasContent = userPrompt.includes('学员回答') && userPrompt.length > 100;
  const score = hasContent ? Math.floor(Math.random() * 30) + 60 : 30;

  return {
    score,
    grade: getGrade(score),
    coveredConcepts: ['期货', '交易'],
    missingConcepts: [],
    comment: hasContent
      ? '回答还行，再接再厉。有些细节可以再深入。'
      : '这...回答太简单了，得多写点。'
  };
}

function getGrade(score) {
  if (score >= 90) return 'S';
  if (score >= 70) return 'A';
  if (score >= 60) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

function getTradingComment(grade, feedback) {
  const comments = {
    'S': '漂亮！操作干净利索，比我当年还利索。',
    'A': '不错不错，操作正确，流程学会了。',
    'B': '还行吧，操作对了，但时机可以更好。',
    'C': '勉强过关，有些操作不太对，回头再练。',
    'D': '这...操作有问题，重来重来。'
  };
  return comments[grade] + ' ' + feedback.join('，') + '。';
}

module.exports = router;