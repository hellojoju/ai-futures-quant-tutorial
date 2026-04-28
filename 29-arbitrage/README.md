---
difficulty: "advanced"
estimated_time: "90分钟"
---

> 🔴 **高级** | ⏱ 90 分钟

**你将学会：** 理解套利原理，学习跨期套利、跨品种套利和统计套利的实现方法。

# 套利策略

## 什么是套利？

```
套利 = 利用价格不合理关系获利

核心思想：
- 相关品种价格应该有稳定关系
- 当关系偏离时，买低估、卖高估
- 等待价格关系恢复正常时获利

特点：
- 风险相对较低（对冲后）
- 收益相对稳定
- 需要同时操作多个品种
```

## 一、跨期套利

### 原理

```
跨期套利 = 同一品种不同月份合约之间的套利

例子：
- 螺纹钢05合约：3800
- 螺纹钢10合约：3900
- 价差：100元

如果认为价差过大：
- 买05合约
- 卖10合约
- 等价差缩小平仓获利
```

### 实现

```python
"""
跨期套利
文件：arbitrage.py
"""

import pandas as pd
import numpy as np

class InterperiodArbitrage:
    """跨期套利"""
    
    def __init__(self, near_symbol, far_symbol, spread_threshold=50):
        """
        参数：
        - near_symbol: 近月合约代码
        - far_symbol: 远月合约代码
        - spread_threshold: 价差阈值
        """
        self.near_symbol = near_symbol
        self.far_symbol = far_symbol
        self.spread_threshold = spread_threshold
    
    def calculate_spread(self, near_df, far_df):
        """
        计算价差
        
        参数：
        - near_df: 近月合约数据
        - far_df: 远月合约数据
        """
        # 合并数据
        merged = pd.merge(
            near_df[['日期', '收盘价']],
            far_df[['日期', '收盘价']],
            on='日期',
            suffixes=('_近月', '_远月')
        )
        
        # 计算价差
        merged['价差'] = merged['收盘价_近月'] - merged['收盘价_远月']
        merged['价差_MA'] = merged['价差'].rolling(window=20).mean()
        merged['价差_STD'] = merged['价差'].rolling(window=20).std()
        
        return merged
    
    def generate_signals(self, spread_df):
        """生成套利信号"""
        spread_df = spread_df.copy()
        
        # 价差标准化
        spread_df['Z值'] = (spread_df['价差'] - spread_df['价差_MA']) / spread_df['价差_STD']
        
        signals = []
        
        for i in range(len(spread_df)):
            z = spread_df['Z值'].iloc[i]
            
            if pd.isna(z):
                signals.append('持有')
            elif z > 2:
                # 价差过大，做空价差（卖近月，买远月）
                signals.append('卖近买远')
            elif z < -2:
                # 价差过小，做多价差（买近月，卖远月）
                signals.append('买近卖远')
            else:
                signals.append('持有')
        
        spread_df['信号'] = signals
        return spread_df
```

## 二、跨品种套利

### 原理

```
跨品种套利 = 相关品种之间的套利

常见组合：
- 螺纹钢 vs 热卷（同属钢材）
- 豆粕 vs 豆油（同源产品）
- 螺纹钢 vs 铁矿石（产业链上下游）
```

### 实现

```python
class CrossVarietyArbitrage:
    """跨品种套利"""
    
    def __init__(self, symbol_a, symbol_b, ratio_range=None):
        """
        参数：
        - symbol_a: 品种A代码
        - symbol_b: 品种B代码
        - ratio_range: 比值合理范围 (下限, 上限)
        """
        self.symbol_a = symbol_a
        self.symbol_b = symbol_b
        self.ratio_range = ratio_range or (0.9, 1.1)
    
    def calculate_ratio(self, df_a, df_b):
        """计算价格比值"""
        merged = pd.merge(
            df_a[['日期', '收盘价']],
            df_b[['日期', '收盘价']],
            on='日期',
            suffixes=('_A', '_B')
        )
        
        # 价格比值
        merged['比值'] = merged['收盘价_A'] / merged['收盘价_B']
        
        # 比值统计
        merged['比值_MA'] = merged['比值'].rolling(window=20).mean()
        merged['比值_STD'] = merged['比值'].rolling(window=20).std()
        
        return merged
    
    def generate_signals(self, ratio_df):
        """生成套利信号"""
        ratio_df = ratio_df.copy()
        
        # 比值标准化
        ratio_df['Z值'] = (ratio_df['比值'] - ratio_df['比值_MA']) / ratio_df['比值_STD']
        
        signals = []
        
        for i in range(len(ratio_df)):
            z = ratio_df['Z值'].iloc[i]
            
            if pd.isna(z):
                signals.append('持有')
            elif z > 2:
                # 比值过大，卖A买B
                signals.append(f'卖{self.symbol_a}买{self.symbol_b}')
            elif z < -2:
                # 比值过小，买A卖B
                signals.append(f'买{self.symbol_a}卖{self.symbol_b}')
            else:
                signals.append('持有')
        
        ratio_df['信号'] = signals
        return ratio_df


class SteelArbitrage:
    """钢材套利（螺纹钢 vs 热卷）"""
    
    def __init__(self):
        self.strategy = CrossVarietyArbitrage('RB', 'HC')
    
    def run(self, rb_df, hc_df):
        """运行套利策略"""
        ratio_df = self.strategy.calculate_ratio(rb_df, hc_df)
        signals = self.strategy.generate_signals(ratio_df)
        return signals
```

## 三、统计套利

### 协整套利

```python
"""
协整套利
"""

from statsmodels.tsa.stattools import coint

class CointegrationArbitrage:
    """协整套利"""
    
    def __init__(self, significance=0.05):
        """
        参数：
        - significance: 协整检验显著性水平
        """
        self.significance = significance
    
    def test_cointegration(self, series_a, series_b):
        """
        检验协整关系
        
        参数：
        - series_a: 价格序列A
        - series_b: 价格序列B
        
        返回：
        - 是否协整
        - 协整系数
        """
        score, pvalue, _ = coint(series_a, series_b)
        
        is_cointegrated = pvalue < self.significance
        
        return is_cointegrated, pvalue
    
    def calculate_spread(self, series_a, series_b, window=20):
        """
        计算价差（基于回归）
        """
        from sklearn.linear_model import LinearRegression
        
        # 滚动回归
        spreads = []
        
        for i in range(window, len(series_a)):
            y = series_a.iloc[i-window:i].values
            X = series_b.iloc[i-window:i].values.reshape(-1, 1)
            
            model = LinearRegression()
            model.fit(X, y)
            
            # 计算残差（价差）
            predicted = model.predict([[series_b.iloc[i]]])[0]
            spread = series_a.iloc[i] - predicted
            spreads.append(spread)
        
        return pd.Series(spreads, index=series_a.index[window:])
    
    def generate_signals(self, spread):
        """生成信号"""
        # 标准化
        mean = spread.rolling(window=20).mean()
        std = spread.rolling(window=20).std()
        z_score = (spread - mean) / std
        
        signals = []
        
        for z in z_score:
            if pd.isna(z):
                signals.append('持有')
            elif z > 2:
                signals.append('卖A买B')
            elif z < -2:
                signals.append('买A卖B')
            else:
                signals.append('持有')
        
        return signals
```

## 四、套利风险管理

### 风险点

```
套利风险：

1. 基差风险
   - 价格关系没有回归
   - 甚至继续扩大

2. 执行风险
   - 两边下单时间差
   - 一边成交，一边没成交

3. 流动性风险
   - 某一边合约流动性差
   - 无法及时平仓

4. 保证金风险
   - 两边都需要保证金
   - 资金占用大
```

### 风险控制

```python
class ArbitrageRiskManager:
    """套利风险管理"""
    
    def __init__(self, max_spread_risk=0.1, stop_loss_ratio=0.05):
        """
        参数：
        - max_spread_risk: 最大价差风险
        - stop_loss_ratio: 止损比例
        """
        self.max_spread_risk = max_spread_risk
        self.stop_loss_ratio = stop_loss_ratio
    
    def check_entry(self, spread, mean_spread, std_spread):
        """
        检查是否可以入场
        
        返回：
        - 是否可以入场
        - 原因
        """
        # 计算Z值
        z = (spread - mean_spread) / std_spread
        
        # 检查偏离程度
        if abs(z) < 1.5:
            return False, "偏离程度不够"
        
        # 检查历史波动
        if std_spread / mean_spread > self.max_spread_risk:
            return False, "价差波动过大"
        
        return True, "可以入场"
    
    def set_stop_loss(self, entry_spread, direction):
        """
        设置止损
        
        参数：
        - entry_spread: 入场价差
        - direction: 方向（1做多价差，-1做空价差）
        """
        if direction == 1:
            stop_loss = entry_spread * (1 - self.stop_loss_ratio)
        else:
            stop_loss = entry_spread * (1 + self.stop_loss_ratio)
        
        return stop_loss
```

## 五、套利实战要点

### 品种选择

```
选择套利品种的原则：

1. 相关性高
   - 同产业链
   - 同原料
   - 同用途

2. 流动性好
   - 两边都是主力合约
   - 成交量大

3. 价差稳定
   - 历史上价差有均值回归特征
   - 不是单边扩大或缩小
```

### 时机选择

```
套利时机：

1. 价差偏离均值
   - Z值 > 2 或 < -2

2. 季节性因素
   - 某些季节价差规律性变化

3. 事件驱动
   - 突发事件导致价差异常

4. 交割月临近
   - 近月和远月价差收敛
```

## 🎯 Try It Now

### 练习 1：计算跨期价差

```python
from arbitrage import InterperiodArbitrage

# 假设有近月和远月数据
strategy = InterperiodArbitrage('RB2505', 'RB2510')
spread_df = strategy.calculate_spread(near_df, far_df)
signals = strategy.generate_signals(spread_df)

print(signals[['日期', '价差', 'Z值', '信号']].tail())
```

### 练习 2：检验协整关系

```python
from arbitrage import CointegrationArbitrage

arb = CointegrationArbitrage()
is_coint, pvalue = arb.test_cointegration(rb_df['收盘价'], hc_df['收盘价'])

print(f"是否协整: {is_coint}")
print(f"P值: {pvalue}")
```

### 练习 3：理解套利风险

```
请向AI解释：

1. 套利和投机的区别是什么？
2. 套利有哪些风险？
3. 如何控制套利风险？
```

## 常见问题

### Q: 套利是无风险吗？

**A: 不是无风险，只是风险相对较低。**

- 价差可能继续扩大
- 执行可能出问题
- 需要严格风控

### Q: 小资金能做套利吗？

**A: 可以，但要注意：**

- 需要同时操作两边
- 两边都要保证金
- 资金要求相对较高

### Q: 如何找到套利机会？

**A: 持续监控：**

- 关注相关品种价差
- 计算价差统计特征
- 发现偏离时行动

## 阶段三完成

恭喜你完成了**进阶篇**的全部学习！

你已经掌握了：
- 基本面量化
- 风险管理
- 机器学习应用
- 自动化交易系统
- 策略优化进阶
- 实盘数据分析
- CTA策略精讲
- 套利策略

下一步，进入**专业篇**，学习更专业的内容：
- 程序化交易接口
- 高频交易基础
- 量化研究方法
- AI深度应用

继续 → [程序化交易接口](30-api-trading.html)