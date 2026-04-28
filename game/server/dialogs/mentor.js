/**
 * 老王导师对话模板
 */

const mentorDialogs = {
  // 欢迎对话
  welcome: {
    avatar: '👨',
    content: '哟，新来的？欢迎加入自营交易团队。\n\n我是老王，在这儿混了十年了。期货这东西，亏钱容易赚钱难。\n\n但你既然来了，我就教你几招。\n\n准备好了没？',
    buttons: [
      { text: '开始', value: 'start', primary: true },
      { text: '先了解一下', value: 'intro' }
    ]
  },

  // 任务开场模板
  taskIntro: {
    templates: [
      '今天有个任务给你：【{taskName}】。\n\n{taskDesc}\n\n这个任务对应的教程章节是【{chapter}】，先去看看，回来我再考你。',
      '来活了！【{taskName}】。\n\n{taskDesc}\n\n别急，先去教程里学学，章节【{chapter}】有你要的知识。',
      '今天练练【{taskName}】。\n\n{taskDesc}\n\n记住，亏钱是交学费，赚钱才是本事。去章节【{chapter}】看看，学会了再来。'
    ],
    buttons: [
      { text: '开始学习', value: 'start', primary: true },
      { text: '先问问细节', value: 'detail' }
    ]
  },

  // 任务完成点评
  taskComplete: {
    templates: [
      '干得不错！【{taskName}】任务完成了。\n\n老王点评："学得挺快，继续加油！"',
      '还行！【{taskName}】过关了。\n\n"记住今天的要点，下次别犯同样的错。"',
      '漂亮！【{taskName}】搞定。\n\n"这个知识点掌握了，后面就顺了。"'
    ],
    buttons: [
      { text: '查看奖励', value: 'reward', primary: true }
    ]
  },

  // 任务详情解释
  taskDetail: {
    content: '这个任务要你搞懂【{taskName}】。\n\n具体来说：{detailDesc}\n\n记住，止损就像刹车，没刹车的车你敢开？\n\n准备好了就开始吧。',
    buttons: [
      { text: '开始任务', value: 'start', primary: true },
      { text: '返回', value: 'back' }
    ]
  },

  // 晋升面试
  promotion: {
    apprenticeToTrader: {
      content: '想当交易员了？来，我问你几个问题。\n\n第一题：期货的保证金是什么意思？',
      questions: [
        {
          question: '期货的保证金是什么意思？',
          options: ['定金', '履约担保', '交易手续费', '账户余额'],
          answer: 1
        },
        {
          question: '爆仓是什么情况？',
          options: ['账户被冻结', '保证金不足被强平', '交易失误', '市场关闭'],
          answer: 1
        }
      ],
      passContent: '答得不错！恭喜晋升为交易员。\n\n以后可以开始做模拟交易了，记住别把钱亏光了。',
      failContent: '还差点意思，回去再学学，下次再来面试。'
    }
  },

  // 破产引导
  bankruptcy: {
    content: '破产了？别慌，这是期货的常态。\n\n老王帮你复盘一下：你的账户归零，是因为...\n\n记住这次教训，风控这块儿别跟我嬉皮笑脸。\n\n给你发点救济金，继续练。',
    reliefAmount: 5000
  },

  // 随机语录
  quotes: [
    '止损就像刹车，没刹车的车你敢开？',
    '别追涨杀跌，那是给韭菜准备的剧本。',
    '策略再好，心态崩了也没用。',
    '回测曲线比我的心电图还好看？别高兴太早。',
    '亏钱是交学费，赚钱才是本事。',
    '期货这东西，亏钱容易赚钱难。',
    '市场永远在变，你的策略也得跟着变。',
    '风控这块儿别跟我嬉皮笑脸。',
    '一笔交易赚不赚钱不重要，重要的是能不能活下来。'
  ],

  // 市场变化提醒
  marketChange: {
    templates: [
      '哟，回来了？这几天市场可热闹了。\n\n【{variety}】涨了{change}%，你之前的策略要是跑起来能赚一笔。\n\n去看看吧。',
      '市场有变化！【{variety}】跌了{change}%。\n\n记住，跌了也别慌，关键是你有没有预案。',
      '新动向！【{variety}】波动{change}%。\n\n去任务中心看看有没有新的支线任务。'
    ]
  }
};

/**
 * 获取随机语录
 */
function getRandomQuote() {
  const quotes = mentorDialogs.quotes;
  return quotes[Math.floor(Math.random() * quotes.length)];
}

/**
 * 生成任务开场对话
 */
function generateTaskIntro(taskName, taskDesc, chapter) {
  const templates = mentorDialogs.taskIntro.templates;
  const template = templates[Math.floor(Math.random() * templates.length)];

  return {
    avatar: mentorDialogs.welcome.avatar,
    content: template
      .replace('{taskName}', taskName)
      .replace('{taskDesc}', taskDesc)
      .replace('{chapter}', chapter),
    buttons: mentorDialogs.taskIntro.buttons
  };
}

/**
 * 生成任务完成对话
 */
function generateTaskComplete(taskName) {
  const templates = mentorDialogs.taskComplete.templates;
  const template = templates[Math.floor(Math.random() * templates.length)];

  return {
    avatar: mentorDialogs.welcome.avatar,
    content: template.replace('{taskName}', taskName),
    buttons: mentorDialogs.taskComplete.buttons
  };
}

/**
 * 生成市场变化提醒
 */
function generateMarketChange(variety, change) {
  const templates = mentorDialogs.marketChange.templates;
  const template = templates[Math.floor(Math.random() * templates.length)];

  const absChange = Math.abs(change);

  return {
    avatar: mentorDialogs.welcome.avatar,
    content: template
      .replace('{variety}', variety)
      .replace('{change}', absChange.toFixed(2))
  };
}

/**
 * 生成带市场数据的任务开场对话
 */
function generateDynamicTaskIntro(task, storyData) {
  const baseTemplate = generateTaskIntro(task.name, task.description, task.chapter || '教程');

  // 在对话前插入市场背景
  const marketContext = storyData.introText || '';
  const enhancedContent = marketContext + baseTemplate.content;

  return {
    ...baseTemplate,
    content: enhancedContent,
    marketContext: storyData.marketContext
  };
}

/**
 * 生成用户登录时的市场提醒对话
 */
function generateLoginDialog(marketReminder) {
  return {
    avatar: '👨',
    content: marketReminder,
    buttons: [
      { text: '继续', value: 'continue', primary: true }
    ]
  };
}

module.exports = {
  mentorDialogs,
  getRandomQuote,
  generateTaskIntro,
  generateTaskComplete,
  generateMarketChange,
  generateDynamicTaskIntro,
  generateLoginDialog
};