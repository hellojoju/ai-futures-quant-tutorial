---
difficulty: "advanced"
estimated_time: "90分钟"
---

> 🔴 **高级** | ⏱ 90 分钟

**你将学会：** 多策略组合方法，动态参数调整，适应市场变化的策略设计。

# 策略优化进阶

## 一、多策略组合

### 为什么需要多策略？

```
单策略的局限：

1. 适应性有限
   - 趋势策略在震荡市亏损
   - 震荡策略在趋势市亏损

2. 稳定性不足
   - 某段时间效果好，某段时间差
   - 收益波动大

多策略的优势：

1. 适应性强
   - 趋势策略 + 震荡策略
   - 不同行情下都有策略适用

2. 风险分散
   - 策略A亏，策略B可能赚
   - 整体收益更平稳
```

### 多策略组合方法

| 方法 | 说明 | 特点 |
|------|------|------|
| **简单投票** | 多策略投票决定 | 简单民主 |
| **加权投票** | 根据策略表现加权 | 表现好的权重高 |
| **独立运行** | 各策略独立运行 | 分散但复杂 |
| **动态选择** | 根据市场状态选择策略 | 智能但难度高 |

### 投票组合实现

```python
"""
多策略投票组合
文件：strategy_combination.py
"""

from collections import Counter

class StrategyVoting:
    """策略投票组合"""
    
    def __init__(self, strategies, min_votes=2):
        """
        参数：
        - strategies: 策略字典 {名称: 策略实例}
        - min_votes: 最小同意票数
        """
        self.strategies = strategies
        self.min_votes = min_votes
    
    def generate_signal(self, df):
        """
        生成组合信号
        
        参数：
        - df: 价格数据
        
        返回：
        - 最终信号
        """
        votes = []
        
        for name, strategy in self.strategies.items():
            result = strategy.generate_signals(df)
            latest_signal = result['信号'].iloc[-1]
            
            # 只统计买入和卖出
            if latest_signal == '买入':
                votes.append('买入')
            elif latest_signal == '卖出':
                votes.append('卖出')
            
            print(f"  {name}: {latest_signal}")
        
        # 计票
        counter = Counter(votes)
        
        # 判断最终信号
        if counter['买入'] >= self.min_votes:
            return '买入'
        elif counter['卖出'] >= self.min_votes:
            return '卖出'
        else:
            return '持有'


class WeightedVoting:
    """加权投票组合"""
    
    def __init__(self, strategies, weights=None):
        """
        参数：
        - strategies: 策略字典
        - weights: 权重字典
        """
        self.strategies = strategies
        
        if weights is None:
            # 等权重
            self.weights = {name: 1/len(strategies) for name in strategies}
        else:
            self.weights = weights
    
    def update_weights(self, performance):
        """
        根据表现更新权重
        
        参数：
        - performance: 各策略表现 {名称: 收益率}
        """
        total = sum(max(0, r) for r in performance.values())
        
        if total > 0:
            new_weights = {}
            for name in self.strategies:
                score = max(0, performance.get(name, 0))
                new_weights[name] = score / total
            self.weights = new_weights
    
    def generate_signal(self, df):
        """生成加权信号"""
        buy_score = 0
        sell_score = 0
        
        for name, strategy in self.strategies.items():
            result = strategy.generate_signals(df)
            latest_signal = result['信号'].iloc[-1]
            weight = self.weights.get(name, 0)
            
            if latest_signal == '买入':
                buy_score += weight
            elif latest_signal == '卖出':
                sell_score += weight
        
        # 比较
        if buy_score > sell_score and buy_score > 0.3:
            return '买入'
        elif sell_score > buy_score and sell_score > 0.3:
            return '卖出'
        else:
            return '持有'
```

## 二、动态参数调整

### 为什么需要动态调整？

```
静态参数的问题：

- 固定20日均线
- 震荡市：频繁止损
- 趋势市：入场太晚

动态调整的好处：

- 震荡市：用更短的均线
- 趋势市：用更长的均线
- 适应不同市场状态
```

### 市场状态识别

```python
"""
市场状态识别
文件：market_state.py
"""

import numpy as np
import pandas as pd

class MarketStateDetector:
    """市场状态识别"""
    
    def __init__(self, lookback=20):
        """
        参数：
        - lookback: 回看周期
        """
        self.lookback = lookback
    
    def detect_state(self, df):
        """
        识别市场状态
        
        返回：
        - 'trending_up': 上升趋势
        - 'trending_down': 下降趋势
        - 'ranging': 震荡
        """
        if len(df) < self.lookback:
            return 'unknown'
        
        recent = df.tail(self.lookback)
        
        # 计算趋势强度
        returns = recent['收盘价'].pct_change().dropna()
        
        # 方法1：价格与均线关系
        ma = recent['收盘价'].mean()
        current_price = recent['收盘价'].iloc[-1]
        
        # 方法2：收益率方向一致性
        positive_returns = (returns > 0).sum()
        negative_returns = (returns < 0).sum()
        
        # 方法3：波动率
        volatility = returns.std()
        
        # 判断
        if positive_returns > self.lookback * 0.65:
            return 'trending_up'
        elif negative_returns > self.lookback * 0.65:
            return 'trending_down'
        elif volatility < 0.02:  # 低波动
            return 'ranging'
        else:
            return 'ranging'  # 默认震荡


class AdaptiveMAStrategy:
    """自适应均线策略"""
    
    def __init__(self):
        self.state_detector = MarketStateDetector()
    
    def get_ma_window(self, state):
        """根据市场状态选择均线周期"""
        if state == 'trending_up' or state == 'trending_down':
            return 20  # 趋势市用较短均线
        else:
            return 60  # 震荡市用较长均线
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 识别市场状态
        state = self.state_detector.detect_state(df)
        
        # 选择均线周期
        ma_window = self.get_ma_window(state)
        
        # 计算均线
        df['MA'] = df['收盘价'].rolling(window=ma_window).mean()
        df['市场状态'] = state
        
        # 生成信号
        signals = []
        for i in range(len(df)):
            if pd.isna(df['MA'].iloc[i]):
                signals.append('等待')
            elif df['收盘价'].iloc[i] > df['MA'].iloc[i]:
                signals.append('买入')
            else:
                signals.append('卖出')
        
        df['信号'] = signals
        return df
```

### 波动率调整

```python
class VolatilityAdjustedStrategy:
    """波动率调整策略"""
    
    def __init__(self, base_ma_window=20):
        self.base_ma_window = base_ma_window
    
    def calculate_volatility(self, df, window=20):
        """计算波动率"""
        returns = df['收盘价'].pct_change()
        volatility = returns.rolling(window=window).std()
        return volatility
    
    def adjust_parameters(self, volatility):
        """根据波动率调整参数"""
        avg_vol = volatility.iloc[-1]
        
        # 高波动：更宽的止损
        if avg_vol > 0.02:
            return {
                'ma_window': 15,
                'stop_loss_pct': 0.05,
                'stop_profit_pct': 0.10
            }
        # 低波动：更窄的止损
        elif avg_vol < 0.01:
            return {
                'ma_window': 30,
                'stop_loss_pct': 0.02,
                'stop_profit_pct': 0.04
            }
        else:
            return {
                'ma_window': 20,
                'stop_loss_pct': 0.03,
                'stop_profit_pct': 0.05
            }
    
    def generate_signals(self, df):
        """生成信号"""
        volatility = self.calculate_volatility(df)
        params = self.adjust_parameters(volatility)
        
        df = df.copy()
        df['MA'] = df['收盘价'].rolling(window=params['ma_window']).mean()
        df['波动率'] = volatility
        
        # 生成信号
        signals = []
        for i in range(len(df)):
            if pd.isna(df['MA'].iloc[i]):
                signals.append('等待')
            elif df['收盘价'].iloc[i] > df['MA'].iloc[i]:
                signals.append('买入')
            else:
                signals.append('卖出')
        
        df['信号'] = signals
        return df
```

## 三、适应市场变化

### 策略轮动

```python
"""
策略轮动
"""

class StrategyRotation:
    """策略轮动"""
    
    def __init__(self, strategies, evaluation_window=60):
        """
        参数：
        - strategies: 策略列表
        - evaluation_window: 评估窗口
        """
        self.strategies = strategies
        self.evaluation_window = evaluation_window
        self.performance = {}
    
    def evaluate_strategies(self, df):
        """评估各策略表现"""
        for name, strategy in self.strategies.items():
            result = strategy.generate_signals(df)
            
            # 计算近期表现
            recent = result.tail(self.evaluation_window)
            
            # 简单计算：信号正确率
            correct = 0
            total = 0
            
            for i in range(len(recent) - 1):
                signal = recent['信号'].iloc[i]
                current_price = recent['收盘价'].iloc[i]
                next_price = recent['收盘价'].iloc[i + 1]
                
                if signal == '买入' and next_price > current_price:
                    correct += 1
                    total += 1
                elif signal == '卖出' and next_price < current_price:
                    correct += 1
                    total += 1
                elif signal in ['买入', '卖出']:
                    total += 1
            
            accuracy = correct / total if total > 0 else 0
            self.performance[name] = accuracy
        
        return self.performance
    
    def select_best_strategy(self):
        """选择最佳策略"""
        if not self.performance:
            return None
        
        best_name = max(self.performance, key=self.performance.get)
        return best_name, self.strategies[best_name]
    
    def generate_signal(self, df):
        """生成信号"""
        # 评估策略
        self.evaluate_strategies(df)
        
        # 选择最佳
        best_name, best_strategy = self.select_best_strategy()
        
        # 用最佳策略生成信号
        result = best_strategy.generate_signals(df)
        
        print(f"当前最佳策略: {best_name} (准确率: {self.performance[best_name]:.2%})")
        
        return result['信号'].iloc[-1]
```

### 市场环境适应

```python
class MarketAdaptiveStrategy:
    """市场自适应策略"""
    
    def __init__(self):
        self.trend_strategy = MAStrategy(ma_window=20)
        self.range_strategy = None  # 布林带策略
        self.state_detector = MarketStateDetector()
    
    def generate_signals(self, df):
        """根据市场状态选择策略"""
        state = self.state_detector.detect_state(df)
        
        if state in ['trending_up', 'trending_down']:
            # 使用趋势策略
            result = self.trend_strategy.generate_signals(df)
            result['使用策略'] = '趋势策略'
        else:
            # 使用震荡策略
            # result = self.range_strategy.generate_signals(df)
            result = self.trend_strategy.generate_signals(df)
            result['使用策略'] = '震荡策略'
        
        result['市场状态'] = state
        return result
```

## 四、持续优化流程

### 优化循环

```
持续优化循环：

         ┌────────────┐
         │  策略运行  │
         └──────┬─────┘
                │
         ┌──────▼─────┐
         │  收集数据  │
         └──────┬─────┘
                │
         ┌──────▼─────┐
         │  分析表现  │
         └──────┬─────┘
                │
         ┌──────▼─────┐
         │  识别问题  │
         └──────┬─────┘
                │
         ┌──────▼─────┐
         │  调整优化  │
         └──────┬─────┘
                │
         └────────────┘ (回到策略运行)
```

### 优化记录

```python
class OptimizationLog:
    """优化记录"""
    
    def __init__(self, filepath='optimization_log.csv'):
        self.filepath = filepath
        self.records = []
    
    def log_optimization(self, strategy_name, old_params, new_params, reason, result):
        """记录优化"""
        record = {
            '日期': datetime.now().strftime('%Y-%m-%d %H:%M'),
            '策略': strategy_name,
            '原参数': str(old_params),
            '新参数': str(new_params),
            '优化原因': reason,
            '优化结果': result
        }
        self.records.append(record)
        
        # 保存
        df = pd.DataFrame(self.records)
        df.to_csv(self.filepath, index=False)
    
    def show_history(self, n=10):
        """显示历史"""
        df = pd.DataFrame(self.records)
        print(df.tail(n))
```

## 🎯 Try It Now

### 练习 1：多策略投票

```python
from strategy_combination import StrategyVoting
from strategy_base import MAStrategy

strategies = {
    '短期均线': MAStrategy(ma_window=10),
    '中期均线': MAStrategy(ma_window=20),
    '长期均线': MAStrategy(ma_window=60)
}

voting = StrategyVoting(strategies, min_votes=2)
signal = voting.generate_signal(df)
print(f"最终信号: {signal}")
```

### 练习 2：动态参数调整

```python
from market_state import AdaptiveMAStrategy

strategy = AdaptiveMAStrategy()
result = strategy.generate_signals(df)
print(result[['日期', '收盘价', '市场状态', '信号']].tail())
```

### 练习 3：策略轮动

```python
from strategy_rotation import StrategyRotation

strategies = {
    '均线20': MAStrategy(20),
    '均线60': MAStrategy(60)
}

rotation = StrategyRotation(strategies)
signal = rotation.generate_signal(df)
```

## 常见问题

### Q: 多策略一定比单策略好吗？

**A: 不一定，取决于策略组合。**

- 相关性高的策略组合效果有限
- 相关性低的策略组合效果好
- 需要测试验证

### Q: 动态调整会不会太复杂？

**A: 可以从简单开始。**

- 先固定参数
- 熟悉后再动态调整
- 逐步增加复杂度

### Q: 多久优化一次策略？

**A: 建议1-3个月评估一次。**

- 太频繁：噪音影响
- 太少：错过改进机会

## 下一章预告

你已经掌握策略优化方法了。下一章学习如何分析实盘数据，持续改进。

下一章，我们学习 **实盘数据分析**：
- 交易记录分析
- 策略表现评估
- 改进方向识别

继续 → [实盘数据分析](27-performance-analysis.html)