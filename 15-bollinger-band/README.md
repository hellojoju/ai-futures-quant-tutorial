---
difficulty: "intermediate"
estimated_time: "75分钟"
---

> 🟡 **中级** | ⏱ 75 分钟

**你将学会：** 理解布林带指标，实现布林带交易策略，与均线策略对比。

# 布林带策略

## 一、布林带是什么？

### 定义

**布林带 = 由三条线组成的指标**

```
三条线：
1. 中轨 = N日均线（通常20日）
2. 上轨 = 中轨 + K × 标准差（通常K=2）
3. 下轨 = 中轨 - K × 标准差（通常K=2）

标准差 = 衡量价格波动的指标
- 波动大时，布林带变宽
- 波动小时，布林带变窄
```

### 布林带的含义

```
布林带的含义：

价格在上轨附近：
- 价格相对较高
- 可能超买
- 可能回调

价格在下轨附近：
- 价格相对较低
- 可能超卖
- 可能反弹

布林带宽度：
- 宽：波动大，市场活跃
- 窄：波动小，可能突破
```

### 布林带策略逻辑

| 策略类型 | 逻辑 | 适合行情 |
|----------|------|----------|
| **突破策略** | 窄布林带 → 可能大波动 | 趋势行情 |
| **回归策略** | 触上轨卖，触下轨买 | 震荡行情 |
| **结合策略** | 窄带突破入场，宽带回归出场 | 综合 |

## 二、布林带计算

### Python实现

```python
"""
布林带计算模块
"""

import pandas as pd
import numpy as np

def calculate_bollinger(df, window=20, num_std=2):
    """
    计算布林带
    
    参数：
    - df: 包含收盘价的数据
    - window: 均线周期（默认20）
    - num_std: 标准差倍数（默认2）
    
    返回：
    - DataFrame 添加布林带三轨
    """
    # 中轨 = 均线
    df['BOLL_MID'] = df['收盘价'].rolling(window=window).mean()
    
    # 标准差
    std = df['收盘价'].rolling(window=window).std()
    
    # 上轨
    df['BOLL_UPPER'] = df['BOLL_MID'] + num_std * std
    
    # 下轨
    df['BOLL_LOWER'] = df['BOLL_MID'] - num_std * std
    
    # 布林带宽度
    df['BOLL_WIDTH'] = df['BOLL_UPPER'] - df['BOLL_LOWER']
    
    return df
```

### 布林带宽度判断

```python
def is_band_narrow(df, threshold_ratio=0.03):
    """
    判断布林带是否窄
    
    参数：
    - df: 数据
    - threshold_ratio: 宽度/中轨比例阈值
    
    返回：
    - bool: 是否窄布林带
    """
    if pd.isna(df['BOLL_WIDTH'].iloc[-1]) or pd.isna(df['BOLL_MID'].iloc[-1]):
        return False
    
    width_ratio = df['BOLL_WIDTH'].iloc[-1] / df['BOLL_MID'].iloc[-1]
    return width_ratio < threshold_ratio
```

## 三、布林带策略实现

### 回归策略（震荡市）

```python
"""
布林带回归策略
适合震荡行情
"""

import pandas as pd

def bollinger_reversal_strategy(df, window=20, num_std=2):
    """
    布林带回归策略
    
    逻辑：
    - 价格触及下轨 → 买入（超卖反弹）
    - 价格触及上轨 → 卖出（超买回调）
    
    参数：
    - df: 价格数据
    - window: 均线周期
    - num_std: 标准差倍数
    
    返回：
    - DataFrame 含信号
    """
    # 计算布林带
    df = calculate_bollinger(df, window, num_std)
    
    signals = []
    positions = []
    entry_prices = []
    
    current_position = 0
    entry_price = 0
    
    for i in range(len(df)):
        close = df['收盘价'].iloc[i]
        upper = df['BOLL_UPPER'].iloc[i]
        lower = df['BOLL_LOWER'].iloc[i]
        
        if pd.isna(upper) or pd.isna(lower):
            signals.append('等待')
            positions.append(0)
            entry_prices.append(0)
            continue
        
        # 空仓状态
        if current_position == 0:
            # 价格触及下轨，买入
            if close <= lower:
                signals.append('买入')
                current_position = 1
                entry_price = close
            else:
                signals.append('持有')
        
        # 持仓状态
        elif current_position == 1:
            # 价格触及上轨，卖出
            if close >= upper:
                signals.append('卖出')
                current_position = 0
                entry_price = 0
            else:
                signals.append('持仓')
        
        positions.append(current_position)
        entry_prices.append(entry_price)
    
    df['信号'] = signals
    df['持仓状态'] = positions
    df['入场价格'] = entry_prices
    
    return df
```

### 突破策略（趋势行情）

```python
"""
布林带突破策略
适合趋势行情
"""

def bollinger_breakout_strategy(df, window=20, num_std=2, narrow_threshold=0.03):
    """
    布林带突破策略
    
    逻辑：
    - 等待布林带变窄（波动减小）
    - 价格突破上轨 → 买入（向上突破）
    - 价格跌破下轨 → 卖出（向下突破）
    
    参数：
    - df: 价格数据
    - window: 均线周期
    - num_std: 标准差倍数
    - narrow_threshold: 窄布林带阈值
    
    返回：
    - DataFrame 含信号
    """
    # 计算布林带
    df = calculate_bollinger(df, window, num_std)
    
    signals = []
    positions = []
    entry_prices = []
    
    current_position = 0
    entry_price = 0
    prev_breakout = None  # 记录上次突破方向
    
    for i in range(len(df)):
        close = df['收盘价'].iloc[i]
        upper = df['BOLL_UPPER'].iloc[i]
        lower = df['BOLL_LOWER'].iloc[i]
        width = df['BOLL_WIDTH'].iloc[i]
        mid = df['BOLL_MID'].iloc[i]
        
        if pd.isna(upper) or pd.isna(lower) or pd.isna(width):
            signals.append('等待')
            positions.append(0)
            entry_prices.append(0)
            continue
        
        # 判断布林带是否窄
        is_narrow = width / mid < narrow_threshold if mid > 0 else False
        
        # 空仓状态
        if current_position == 0:
            # 布林带窄且向上突破
            if close > upper and (is_narrow or prev_breakout == 'up'):
                signals.append('买入')
                current_position = 1
                entry_price = close
                prev_breakout = 'up'
            else:
                signals.append('持有')
        
        # 持仓状态
        elif current_position == 1:
            # 回归中轨卖出
            if close <= df['BOLL_MID'].iloc[i]:
                signals.append('卖出')
                current_position = 0
                entry_price = 0
            # 跌破下轨止损
            elif close < lower:
                signals.append('止损卖出')
                current_position = 0
                entry_price = 0
            else:
                signals.append('持仓')
        
        positions.append(current_position)
        entry_prices.append(entry_price)
    
    df['信号'] = signals
    df['持仓状态'] = positions
    df['入场价格'] = entry_prices
    
    return df
```

### 完整策略类

```python
"""
布林带策略完整实现
文件：bollinger_strategy.py
"""

import pandas as pd
import numpy as np
import akshare as ak

class BollingerStrategy:
    """布林带策略"""
    
    def __init__(self, symbol, window=20, num_std=2, strategy_type='reversal'):
        """
        参数：
        - symbol: 品种代码
        - window: 均线周期
        - num_std: 标准差倍数
        - strategy_type: 'reversal'(回归) 或 'breakout'(突破)
        """
        self.symbol = symbol
        self.window = window
        self.num_std = num_std
        self.strategy_type = strategy_type
        self.df = None
    
    def load_data(self, start_date=None, end_date=None):
        """加载数据"""
        df = ak.futures_main_sina(symbol=self.symbol)
        df.columns = ['日期', '开盘价', '最高价', '最低价', '收盘价', '成交量', '持仓量']
        df['日期'] = pd.to_datetime(df['日期'])
        df = df.sort_values('日期')
        
        if start_date:
            df = df[df['日期'] >= pd.to_datetime(start_date)]
        if end_date:
            df = df[df['日期'] <= pd.to_datetime(end_date)]
        
        self.df = df
        return df
    
    def calculate_bollinger(self):
        """计算布林带"""
        self.df['BOLL_MID'] = self.df['收盘价'].rolling(window=self.window).mean()
        std = self.df['收盘价'].rolling(window=self.window).std()
        self.df['BOLL_UPPER'] = self.df['BOLL_MID'] + self.num_std * std
        self.df['BOLL_LOWER'] = self.df['BOLL_MID'] - self.num_std * std
        self.df['BOLL_WIDTH'] = self.df['BOLL_UPPER'] - self.df['BOLL_LOWER']
        return self.df
    
    def generate_signals(self):
        """生成信号"""
        if self.strategy_type == 'reversal':
            return self._reversal_signals()
        else:
            return self._breakout_signals()
    
    def _reversal_signals(self):
        """回归策略信号"""
        signals = []
        positions = []
        entry_prices = []
        
        current_position = 0
        entry_price = 0
        
        for i in range(len(self.df)):
            close = self.df['收盘价'].iloc[i]
            upper = self.df['BOLL_UPPER'].iloc[i]
            lower = self.df['BOLL_LOWER'].iloc[i]
            
            if pd.isna(upper) or pd.isna(lower):
                signals.append('等待')
                positions.append(0)
                entry_prices.append(0)
                continue
            
            if current_position == 0:
                if close <= lower:
                    signals.append('买入')
                    current_position = 1
                    entry_price = close
                else:
                    signals.append('持有')
            
            elif current_position == 1:
                if close >= upper:
                    signals.append('卖出')
                    current_position = 0
                    entry_price = 0
                else:
                    signals.append('持仓')
            
            positions.append(current_position)
            entry_prices.append(entry_price)
        
        self.df['信号'] = signals
        self.df['持仓状态'] = positions
        self.df['入场价格'] = entry_prices
        
        return self.df
    
    def _breakout_signals(self):
        """突破策略信号"""
        signals = []
        positions = []
        entry_prices = []
        
        current_position = 0
        entry_price = 0
        
        for i in range(len(self.df)):
            close = self.df['收盘价'].iloc[i]
            upper = self.df['BOLL_UPPER'].iloc[i]
            lower = self.df['BOLL_LOWER'].iloc[i]
            mid = self.df['BOLL_MID'].iloc[i]
            
            if pd.isna(upper) or pd.isna(lower):
                signals.append('等待')
                positions.append(0)
                entry_prices.append(0)
                continue
            
            if current_position == 0:
                if close > upper:
                    signals.append('买入')
                    current_position = 1
                    entry_price = close
                else:
                    signals.append('持有')
            
            elif current_position == 1:
                if close <= mid:
                    signals.append('卖出')
                    current_position = 0
                    entry_price = 0
                elif close < lower:
                    signals.append('止损卖出')
                    current_position = 0
                    entry_price = 0
                else:
                    signals.append('持仓')
            
            positions.append(current_position)
            entry_prices.append(entry_price)
        
        self.df['信号'] = signals
        self.df['持仓状态'] = positions
        self.df['入场价格'] = entry_prices
        
        return self.df
    
    def run(self, start_date=None, end_date=None):
        """运行策略"""
        self.load_data(start_date, end_date)
        self.calculate_bollinger()
        self.generate_signals()
        return self.df

# 使用示例
if __name__ == "__main__":
    # 回归策略（适合震荡市）
    strategy1 = BollingerStrategy("RB0", strategy_type='reversal')
    result1 = strategy1.run("2024-01-01", "2024-12-31")
    
    # 突破策略（适合趋势市）
    strategy2 = BollingerStrategy("RB0", strategy_type='breakout')
    result2 = strategy2.run("2024-01-01", "2024-12-31")
    
    print("回归策略信号：")
    print(result1['信号'].value_counts())
    
    print("\n突破策略信号：")
    print(result2['信号'].value_counts())
```

## 四、与均线策略对比

### 对比分析

| 方面 | 均线策略 | 布林带策略 |
|------|----------|------------|
| **信号类型** | 趋势跟踪 | 回归或突破 |
| **适合行情** | 趋势行情 | 震荡（回归）或趋势（突破） |
| **参数** | 均线周期 | 均线周期+标准差倍数 |
| **优点** | 简单，能抓大趋势 | 能适应不同行情 |
| **缺点** | 震荡市亏损 | 参数多，选择难 |

### 如何选择？

```
判断当前行情：

趋势行情（适合均线或布林带突破）：
- 价格持续上涨或下跌
- 布林带宽度较大
- 均线方向明确

震荡行情（适合布林带回归）：
- 价格在一定区间波动
- 布林带宽度稳定
- 均线来回穿越价格

可以两个策略同时测试，看哪个效果更好。
```

## 🎯 Try It Now

### 练习 1：运行布林带策略

运行代码：

```python
strategy = BollingerStrategy("RB0", strategy_type='reversal')
result = strategy.run("2024-01-01", "2024-12-31")
print(result[['日期', '收盘价', 'BOLL_UPPER', 'BOLL_LOWER', '信号']].tail(20))
```

### 练习 2：对比两种策略

```python
# 运行均线策略
from ma_strategy import MAStrategy
ma_strategy = MAStrategy("RB0")
ma_result = ma_strategy.run("2024-01-01", "2024-12-31")

# 运行布林带策略
boll_strategy = BollingerStrategy("RB0", strategy_type='reversal')
boll_result = boll_strategy.run("2024-01-01", "2024-12-31")

# 对比信号数量
print("均线策略交易次数:", len(ma_result[ma_result['信号'].isin(['买入', '卖出'])]))
print("布林带策略交易次数:", len(boll_result[boll_result['信号'].isin(['买入', '卖出'])]))
```

### 练习 3：用AI分析选择

把两个策略结果发给AI：

```
我有两个策略的回测结果：
均线策略：XXX次交易，收益率XX%
布林带回归策略：XXX次交易，收益率XX%

请帮我分析：
1. 哪个策略更适合当前螺纹钢？
2. 应该怎么选择？
```

## 常见问题

### Q: 布林带参数怎么选？

**A: 常用20日均线、2倍标准差。**

可以尝试：
- 均线周期：10日、20日、60日
- 标准差倍数：1.5、2、2.5

不同品种可能需要不同参数。

### Q: 回归策略和突破策略选哪个？

**A: 看行情类型。**

- 震荡市 → 回归策略
- 趋势市 → 突破策略

可以同时测试两种，看哪个效果好。

### Q: 布林带和其他指标怎么配合？

**A: 可以加入确认条件。**

比如：
- 布林带 + RSI：触下轨且RSI<30才买入
- 布林带 + 成交量：突破时成交量放大才买入

## 下一章预告

你已经学习了均线和布林带两种策略。下一步，学习如何系统地回测策略。

下一章，我们学习 **回测系统**：
- 回测的完整流程
- 如何计算收益指标
- 如何判断策略是否可用

继续 → [回测系统](16-backtest-system.html)