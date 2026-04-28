---
difficulty: "advanced"
estimated_time: "100分钟"
---

> 🔴 **高级** | ⏱ 100 分钟

**你将学会：** 深入理解CTA策略，学习趋势跟踪和均值回归两大类策略的实现。

# CTA策略精讲

## 什么是CTA？

```
CTA = Commodity Trading Advisor（商品交易顾问）

在量化领域，CTA通常指：
- 趋势跟踪策略
- 商品期货量化策略

特点：
- 追求趋势行情
- 控制回撤风险
- 长期正收益
```

## 一、趋势跟踪策略

### 核心思想

```
趋势跟踪：

理念：价格有惯性，趋势会持续
方法：识别趋势 → 跟随趋势 → 趋势结束退出

"截断亏损，让利润奔跑"
```

### 经典趋势策略

#### 1. 均线系统

```python
"""
均线趋势系统
文件：cta_trend.py
"""

import pandas as pd
import numpy as np

class DualMASystem:
    """双均线系统"""
    
    def __init__(self, fast_period=20, slow_period=60):
        """
        参数：
        - fast_period: 快线周期
        - slow_period: 慢线周期
        """
        self.fast_period = fast_period
        self.slow_period = slow_period
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 计算均线
        df['MA_fast'] = df['收盘价'].rolling(window=self.fast_period).mean()
        df['MA_slow'] = df['收盘价'].rolling(window=self.slow_period).mean()
        
        # 生成信号
        signals = ['持有']
        
        for i in range(1, len(df)):
            # 金叉：快线上穿慢线
            if (df['MA_fast'].iloc[i-1] <= df['MA_slow'].iloc[i-1] and 
                df['MA_fast'].iloc[i] > df['MA_slow'].iloc[i]):
                signals.append('买入')
            
            # 死叉：快线下穿慢线
            elif (df['MA_fast'].iloc[i-1] >= df['MA_slow'].iloc[i-1] and 
                  df['MA_fast'].iloc[i] < df['MA_slow'].iloc[i]):
                signals.append('卖出')
            
            else:
                signals.append('持有')
        
        df['信号'] = signals
        return df


class TripleMASystem:
    """三均线系统"""
    
    def __init__(self, short=10, medium=20, long=60):
        self.short = short
        self.medium = medium
        self.long = long
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 三条均线
        df['MA_short'] = df['收盘价'].rolling(window=self.short).mean()
        df['MA_medium'] = df['收盘价'].rolling(window=self.medium).mean()
        df['MA_long'] = df['收盘价'].rolling(window=self.long).mean()
        
        signals = ['持有']
        
        for i in range(1, len(df)):
            # 多头排列：短>中>长
            if (df['MA_short'].iloc[i] > df['MA_medium'].iloc[i] > df['MA_long'].iloc[i]):
                if signals[-1] != '买入':
                    signals.append('买入')
                else:
                    signals.append('持有')
            
            # 空头排列：短<中<长
            elif (df['MA_short'].iloc[i] < df['MA_medium'].iloc[i] < df['MA_long'].iloc[i]):
                if signals[-1] == '买入':
                    signals.append('卖出')
                else:
                    signals.append('持有')
            
            else:
                signals.append('持有')
        
        df['信号'] = signals
        return df
```

#### 2. 突破系统

```python
class DonchianChannel:
    """唐奇安通道突破"""
    
    def __init__(self, period=20):
        """
        参数：
        - period: 通道周期
        """
        self.period = period
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 计算通道
        df['上轨'] = df['最高价'].rolling(window=self.period).max()
        df['下轨'] = df['最低价'].rolling(window=self.period).min()
        
        signals = ['持有']
        position = 0
        
        for i in range(1, len(df)):
            # 突破上轨买入
            if df['收盘价'].iloc[i] > df['上轨'].iloc[i-1]:
                if position == 0:
                    signals.append('买入')
                    position = 1
                else:
                    signals.append('持有')
            
            # 跌破下轨卖出
            elif df['收盘价'].iloc[i] < df['下轨'].iloc[i-1]:
                if position == 1:
                    signals.append('卖出')
                    position = 0
                else:
                    signals.append('持有')
            
            else:
                signals.append('持有')
        
        df['信号'] = signals
        return df


class PriceBreakout:
    """价格突破系统"""
    
    def __init__(self, lookback=20, breakout_pct=0.02):
        """
        参数：
        - lookback: 回看周期
        - breakout_pct: 突破比例
        """
        self.lookback = lookback
        self.breakout_pct = breakout_pct
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 计算近期高低点
        df['近期高点'] = df['最高价'].rolling(window=self.lookback).max()
        df['近期低点'] = df['最低价'].rolling(window=self.lookback).min()
        
        # 突破阈值
        df['买入阈值'] = df['近期高点'] * (1 - self.breakout_pct)
        df['卖出阈值'] = df['近期低点'] * (1 + self.breakout_pct)
        
        signals = ['持有']
        
        for i in range(1, len(df)):
            if df['收盘价'].iloc[i] > df['买入阈值'].iloc[i-1]:
                signals.append('买入')
            elif df['收盘价'].iloc[i] < df['卖出阈值'].iloc[i-1]:
                signals.append('卖出')
            else:
                signals.append('持有')
        
        df['信号'] = signals
        return df
```

#### 3. ATR通道系统

```python
class ATRChannel:
    """ATR通道系统"""
    
    def __init__(self, atr_period=14, multiplier=3):
        self.atr_period = atr_period
        self.multiplier = multiplier
    
    def calculate_atr(self, df):
        """计算ATR"""
        high = df['最高价']
        low = df['最低价']
        close = df['收盘价']
        
        tr1 = high - low
        tr2 = abs(high - close.shift(1))
        tr3 = abs(low - close.shift(1))
        
        tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
        atr = tr.rolling(window=self.atr_period).mean()
        
        return atr
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 计算ATR
        df['ATR'] = self.calculate_atr(df)
        
        # 计算通道
        df['中轨'] = df['收盘价'].rolling(window=self.atr_period).mean()
        df['上轨'] = df['中轨'] + self.multiplier * df['ATR']
        df['下轨'] = df['中轨'] - self.multiplier * df['ATR']
        
        signals = ['持有']
        
        for i in range(1, len(df)):
            if pd.isna(df['上轨'].iloc[i]):
                signals.append('持有')
                continue
            
            # 突破上轨买入
            if df['收盘价'].iloc[i] > df['上轨'].iloc[i]:
                signals.append('买入')
            # 跌破下轨卖出
            elif df['收盘价'].iloc[i] < df['下轨'].iloc[i]:
                signals.append('卖出')
            else:
                signals.append('持有')
        
        df['信号'] = signals
        return df
```

## 二、均值回归策略

### 核心思想

```
均值回归：

理念：价格偏离太远会回归
方法：识别超买超卖 → 反向操作 → 价格回归后平仓

"涨多了会跌，跌多了会涨"
```

### 经典均值回归策略

```python
"""
均值回归策略
文件：cta_mean_reversion.py
"""

class BollingerReversion:
    """布林带回归策略"""
    
    def __init__(self, period=20, std_multiplier=2):
        self.period = period
        self.std_multiplier = std_multiplier
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 计算布林带
        df['中轨'] = df['收盘价'].rolling(window=self.period).mean()
        std = df['收盘价'].rolling(window=self.period).std()
        df['上轨'] = df['中轨'] + self.std_multiplier * std
        df['下轨'] = df['中轨'] - self.std_multiplier * std
        
        signals = ['持有']
        
        for i in range(1, len(df)):
            if pd.isna(df['上轨'].iloc[i]):
                signals.append('持有')
                continue
            
            # 触及下轨买入（超卖）
            if df['收盘价'].iloc[i] <= df['下轨'].iloc[i]:
                signals.append('买入')
            # 触及上轨卖出（超买）
            elif df['收盘价'].iloc[i] >= df['上轨'].iloc[i]:
                signals.append('卖出')
            else:
                signals.append('持有')
        
        df['信号'] = signals
        return df


class RSIMeanReversion:
    """RSI均值回归策略"""
    
    def __init__(self, period=14, oversold=30, overbought=70):
        self.period = period
        self.oversold = oversold
        self.overbought = overbought
    
    def calculate_rsi(self, prices):
        """计算RSI"""
        delta = prices.diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=self.period).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=self.period).mean()
        
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        
        return rsi
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 计算RSI
        df['RSI'] = self.calculate_rsi(df['收盘价'])
        
        signals = ['持有']
        
        for i in range(1, len(df)):
            if pd.isna(df['RSI'].iloc[i]):
                signals.append('持有')
                continue
            
            # RSI超卖买入
            if df['RSI'].iloc[i] < self.oversold:
                signals.append('买入')
            # RSI超买卖出
            elif df['RSI'].iloc[i] > self.overbought:
                signals.append('卖出')
            else:
                signals.append('持有')
        
        df['信号'] = signals
        return df
```

## 三、策略组合

### 趋势+回归组合

```python
class CombinedStrategy:
    """趋势+回归组合策略"""
    
    def __init__(self):
        self.trend_strategy = DualMASystem(20, 60)
        self.reversion_strategy = BollingerReversion(20, 2)
    
    def generate_signals(self, df):
        """生成信号"""
        # 趋势信号
        trend_result = self.trend_strategy.generate_signals(df)
        trend_signal = trend_result['信号'].iloc[-1]
        
        # 回归信号
        reversion_result = self.reversion_strategy.generate_signals(df)
        reversion_signal = reversion_result['信号'].iloc[-1]
        
        # 组合逻辑
        # 趋势向上时，只用趋势策略
        # 震荡时，用回归策略
        
        df = df.copy()
        df['趋势信号'] = trend_result['信号']
        df['回归信号'] = reversion_result['信号']
        
        # 简单组合
        if trend_signal == '买入':
            final_signal = '买入'
        elif trend_signal == '卖出':
            final_signal = '卖出'
        else:
            final_signal = reversion_signal
        
        df['最终信号'] = final_signal
        return df
```

## 四、CTA策略要点

### 优势

```
CTA策略优势：

1. 规则明确
   - 入场条件明确
   - 出场条件明确
   - 无主观判断

2. 风险可控
   - 固定止损
   - 仓位管理
   - 分散风险

3. 长期有效
   - 趋势是市场永恒特征
   - 策略逻辑不会过时
```

### 挑战

```
CTA策略挑战：

1. 震荡市亏损
   - 趋势策略在震荡市反复止损
   - 需要识别市场状态

2. 滑点成本
   - 突破策略滑点大
   - 需要考虑成本

3. 参数敏感
   - 不同参数效果差异大
   - 需要稳健参数
```

### 优化方向

```
优化方向：

1. 市场识别
   - 识别趋势市 vs 震荡市
   - 动态切换策略

2. 多品种分散
   - 相关性低的品种组合
   - 降低单一品种风险

3. 多周期配合
   - 大周期定方向
   - 小周期找入场

4. 风险管理
   - 严格止损
   - 仓位控制
   - 回撤管理
```

## 🎯 Try It Now

### 练习 1：运行双均线系统

```python
from cta_trend import DualMASystem

strategy = DualMASystem(fast_period=20, slow_period=60)
result = strategy.generate_signals(df)
print(result[['日期', '收盘价', 'MA_fast', 'MA_slow', '信号']].tail())
```

### 练习 2：运行唐奇安通道

```python
from cta_trend import DonchianChannel

strategy = DonchianChannel(period=20)
result = strategy.generate_signals(df)
```

### 练习 3：对比趋势和回归策略

```
请向AI解释：

1. 趋势跟踪和均值回归的核心区别是什么？
2. 各自适合什么市场环境？
3. 如何判断当前适合哪种策略？
```

## 常见问题

### Q: CTA策略适合小资金吗？

**A: 适合，但要简化。**

- 小资金做1-2个品种
- 使用简单策略
- 严格执行纪律

### Q: 趋势策略和回归策略选哪个？

**A: 都可以做，关键是识别市场状态。**

- 趋势市用趋势策略
- 震荡市用回归策略
- 不会判断就用组合策略

### Q: CTA策略收益预期是多少？

**A: 年化15-30%是合理预期。**

- 追求过高风险太大
- 稳定盈利更重要
- 控制回撤是关键

## 下一章预告

你已经深入理解CTA策略了。下一章学习套利策略。

下一章，我们学习 **套利策略**：
- 跨期套利
- 跨品种套利
- 统计套利

继续 → [套利策略](29-arbitrage.html)