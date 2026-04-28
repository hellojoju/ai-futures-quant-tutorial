/**
 * 技能定义数据
 */

const SKILLS_DATA = {
  technical: {
    name: '技术分析流',
    icon: '📊',
    description: '趋势判断、指标运用',
    skills: [
      {
        id: 'ma-basic',
        name: '均线基础',
        level: 'basic',
        description: '理解均线原理，能识别金叉死叉',
        requirement: { tasks: ['a1'], exp: 0 },
        reward: { analysis: 5 }
      },
      {
        id: 'ma-advanced',
        name: '均线进阶',
        level: 'intermediate',
        description: '多周期均线系统，趋势判断',
        requirement: { skills: ['ma-basic'], tasks: ['t1'] },
        reward: { analysis: 10 }
      },
      {
        id: 'bollinger',
        name: '布林带',
        level: 'intermediate',
        description: '波动率交易，突破策略',
        requirement: { skills: ['ma-basic'], tasks: ['t2'] },
        reward: { analysis: 10 }
      },
      {
        id: 'macd',
        name: 'MACD分析',
        level: 'intermediate',
        description: '动能指标，趋势确认',
        requirement: { skills: ['ma-basic'], exp: 100 },
        reward: { analysis: 10 }
      },
      {
        id: 'pattern',
        name: '形态识别',
        level: 'advanced',
        description: 'K线形态，反转信号',
        requirement: { skills: ['ma-advanced', 'bollinger'], exp: 300 },
        reward: { analysis: 15 }
      },
      {
        id: 'trend-master',
        name: '趋势大师',
        level: 'expert',
        description: '综合趋势分析能力',
        requirement: { skills: ['pattern', 'macd'], exp: 500, profits: 1000 },
        reward: { analysis: 25 }
      }
    ]
  },
  fundamental: {
    name: '基本面流派',
    icon: '📈',
    description: '数据分析、产业研究',
    skills: [
      {
        id: 'supply-demand',
        name: '供需分析',
        level: 'basic',
        description: '理解供需关系对价格的影响',
        requirement: { tasks: ['a3'], exp: 50 },
        reward: { research: 5 }
      },
      {
        id: 'inventory',
        name: '库存分析',
        level: 'intermediate',
        description: '库存数据解读，预判价格走势',
        requirement: { skills: ['supply-demand'], exp: 150 },
        reward: { research: 10 }
      },
      {
        id: 'macro',
        name: '宏观解读',
        level: 'intermediate',
        description: '宏观经济对期货的影响',
        requirement: { skills: ['supply-demand'], tasks: ['s1'] },
        reward: { research: 10 }
      },
      {
        id: 'industry-chain',
        name: '产业链分析',
        level: 'advanced',
        description: '完整产业链研究',
        requirement: { skills: ['inventory', 'macro'], exp: 400 },
        reward: { research: 15 }
      }
    ]
  },
  arbitrage: {
    name: '套利流派',
    icon: '⚖️',
    description: '价差交易、跨市场',
    skills: [
      {
        id: 'spread-basic',
        name: '价差基础',
        level: 'basic',
        description: '理解价差交易原理',
        requirement: { tasks: ['a4'], exp: 100 },
        reward: { risk: 5 }
      },
      {
        id: 'calendar-spread',
        name: '跨期套利',
        level: 'intermediate',
        description: '近远月合约价差交易',
        requirement: { skills: ['spread-basic'], exp: 200 },
        reward: { risk: 10 }
      },
      {
        id: 'cross-variety',
        name: '跨品种套利',
        level: 'advanced',
        description: '相关品种价差交易',
        requirement: { skills: ['calendar-spread'], exp: 400 },
        reward: { risk: 15 }
      }
    ]
  },
  ml: {
    name: '机器学习流',
    icon: '🤖',
    description: 'AI进阶应用',
    skills: [
      {
        id: 'data-clean',
        name: '数据清洗',
        level: 'basic',
        description: '数据预处理基础',
        requirement: { tasks: ['s3'], exp: 200 },
        reward: { coding: 5 }
      },
      {
        id: 'feature-engineering',
        name: '特征工程',
        level: 'intermediate',
        description: '构建有效特征',
        requirement: { skills: ['data-clean'], exp: 300 },
        reward: { coding: 10 }
      },
      {
        id: 'model-training',
        name: '模型训练',
        level: 'intermediate',
        description: '机器学习模型训练',
        requirement: { skills: ['feature-engineering'], exp: 400 },
        reward: { coding: 10 }
      },
      {
        id: 'deep-learning',
        name: '深度学习',
        level: 'advanced',
        description: '神经网络在交易中的应用',
        requirement: { skills: ['model-training'], exp: 600 },
        reward: { coding: 20 }
      }
    ]
  }
};

const LEVEL_ORDER = ['basic', 'intermediate', 'advanced', 'expert'];
const LEVEL_NAMES = {
  basic: '基础',
  intermediate: '中级',
  advanced: '高级',
  expert: '专家'
};

module.exports = {
  SKILLS_DATA,
  LEVEL_ORDER,
  LEVEL_NAMES
};