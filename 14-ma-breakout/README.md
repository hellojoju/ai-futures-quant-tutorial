---
difficulty: "intermediate"
estimated_time: "90分钟"
---

> 🟡 **中级** | ⏱ 90 分钟

**你将学会：** 实现一个完整的均线突破策略，包括数据获取、信号生成、回测验证。

# 均线突破策略

## 本章目标

我们将用AI帮助，从零开始实现一个完整的量化策略：

```
流程：
1. 理解策略逻辑
2. 获取历史数据
3. 生成交易信号
4. 回测验证效果
5. 分析改进方向
```

## 一、策略逻辑详解

### 什么是均线突破？

**均线 = 过去N天价格的平均值**

均线可以平滑价格波动，反映价格趋势。

```
均线突破逻辑：

当价格突破均线向上：
- 说明近期价格高于平均值
- 可能开始上涨趋势
- → 买入信号

当价格跌破均线向下：
- 说明近期价格低于平均值
- 可能开始下跌趋势
- → 卖出信号
```

### 参数选择

| 参数 | 常用值 | 说明 |
|------|--------|------|
| **均线周期** | 20日 | 最常用，反映一个月趋势 |
| **均线周期** | 60日 | 反映两个月趋势，更稳定 |
| **突破确认** | 收盘价突破 | 更可靠，避免盘中假突破 |
| **止损比例** | 3% | 跌破均线3%止损 |
| **止盈比例** | 5% | 涨5%止盈 |

### 策略优缺点

```
优点：
1. 简单易懂
2. 能抓住大趋势
3. 实现容易

缺点：
1. 震荡市容易亏损（来回止损）
2. 信号滞后（突破后才入场）
3. 需要选择合适参数
```

## 二、数据获取

### 数据来源选择

| 来源 | 说明 | 推荐 |
|------|------|------|
| **AkShare** | Python库，免费 | ✅ 推荐 |
| **Tushare** | Python库，部分免费 | ✅ 推荐 |
| **期货公司** | 需开户，数据更准确 | 可选 |
| **付费数据** | Wind等专业数据 | 进阶后考虑 |

### AkShare安装和使用

```python
# 安装
pip install akshare

# 基本使用
import akshare as ak

# 获取螺纹钢主力合约历史数据
df = ak.futures_main_sina(symbol="RB0")

# 数据包含：
# - 日期
# - 开盘价
# - 最高价
# - 最低价
# - 收盘价
# - 成交量
# - 持仓量
```

### 完整数据获取代码

```python
"""
数据获取模块
文件：data_loader.py
"""

import akshare as ak
import pandas as pd
from datetime import datetime

def load_futures_data(symbol, start_date=None, end_date=None):
    """
    获取期货历史数据
    
    参数：
    - symbol: 品种代码（如 "RB0" 表示螺纹钢主力）
    - start_date: 开始日期（可选）
    - end_date: 结束日期（可选）
    
    返回：
    - DataFrame 包含日期、开盘价、收盘价等
    """
    print(f"正在获取 {symbol} 数据...")
    
    # 获取数据
    df = ak.futures_main_sina(symbol=symbol)
    
    # 确保列名统一
    df.columns = ['日期', '开盘价', '最高价', '最低价', '收盘价', '成交量', '持仓量']
    
    # 转换日期格式
    df['日期'] = pd.to_datetime(df['日期'])
    
    # 按日期排序
    df = df.sort_values('日期')
    
    # 日期筛选
    if start_date:
        df = df[df['日期'] >= pd.to_datetime(start_date)]
    if end_date:
        df = df[df['日期'] <= pd.to_datetime(end_date)]
    
    print(f"获取数据完成，共 {len(df)} 条记录")
    
    return df

# 使用示例
if __name__ == "__main__":
    # 获取螺纹钢2024年数据
    df = load_futures_data("RB0", "2024-01-01", "2024-12-31")
    print(df.head())
```

### 常见品种代码

| 品种 | AkShare代码 |
|------|-------------|
| 螺纹钢 | RB0（主力） |
| 铜 | CU0（主力） |
| 豆粕 | M0（主力） |
| 铁矿石 | I0（主力） |
| 黄金 | AU0（主力） |

## 三、策略实现

### 计算均线

```python
"""
策略核心模块
文件：strategy.py
"""

import pandas as pd
import numpy as np

def calculate_ma(df, window=20):
    """
    计算移动平均线
    
    参数：
    - df: 包含收盘价的数据
    - window: 均线周期
    
    返回：
    - 添加了MA列的DataFrame
    """
    df['MA'] = df['收盘价'].rolling(window=window).mean()
    return df

def generate_signals(df, stop_loss_pct=0.03, stop_profit_pct=0.05):
    """
    生成交易信号
    
    参数：
    - df: 包含收盘价和MA的数据
    - stop_loss_pct: 止损比例（默认3%）
    - stop_profit_pct: 止盈比例（默认5%）
    
    返回：
    - 添加了信号列的DataFrame
    """
    signals = []
    positions = []  # 持仓状态
    entry_prices = []  # 入场价格
    
    current_position = 0  # 当前持仓：0空仓，1持仓
    entry_price = 0
    
    for i in range(len(df)):
        close = df['收盘价'].iloc[i]
        ma = df['MA'].iloc[i]
        
        # 如果均线还没计算出来（前20天）
        if pd.isna(ma):
            signals.append('等待')
            positions.append(0)
            entry_prices.append(0)
            continue
        
        # 空仓状态，判断是否买入
        if current_position == 0:
            if close > ma:
                # 收盘价突破均线，买入信号
                signals.append('买入')
                current_position = 1
                entry_price = close
            else:
                signals.append('持有')
        
        # 持仓状态，判断是否卖出
        elif current_position == 1:
            # 止损检查
            if close < entry_price * (1 - stop_loss_pct):
                signals.append('止损卖出')
                current_position = 0
                entry_price = 0
            
            # 止盈检查
            elif close > entry_price * (1 + stop_profit_pct):
                signals.append('止盈卖出')
                current_position = 0
                entry_price = 0
            
            # 正常持仓，检查是否跌破均线
            elif close < ma:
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

### 完整策略代码

```python
"""
均线突破策略完整实现
文件：ma_strategy.py
"""

import pandas as pd
import akshare as ak

class MAStrategy:
    """均线突破策略"""
    
    def __init__(self, symbol, ma_window=20, stop_loss_pct=0.03, stop_profit_pct=0.05):
        """
        初始化策略
        
        参数：
        - symbol: 品种代码
        - ma_window: 均线周期
        - stop_loss_pct: 止损比例
        - stop_profit_pct: 止盈比例
        """
        self.symbol = symbol
        self.ma_window = ma_window
        self.stop_loss_pct = stop_loss_pct
        self.stop_profit_pct = stop_profit_pct
        self.df = None
    
    def load_data(self, start_date=None, end_date=None):
        """加载历史数据"""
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
    
    def calculate_ma(self):
        """计算均线"""
        self.df['MA'] = self.df['收盘价'].rolling(window=self.ma_window).mean()
        return self.df
    
    def generate_signals(self):
        """生成交易信号"""
        signals = []
        positions = []
        entry_prices = []
        
        current_position = 0
        entry_price = 0
        
        for i in range(len(self.df)):
            close = self.df['收盘价'].iloc[i]
            ma = self.df['MA'].iloc[i]
            
            if pd.isna(ma):
                signals.append('等待')
                positions.append(0)
                entry_prices.append(0)
                continue
            
            if current_position == 0:
                if close > ma:
                    signals.append('买入')
                    current_position = 1
                    entry_price = close
                else:
                    signals.append('持有')
            
            elif current_position == 1:
                if close < entry_price * (1 - self.stop_loss_pct):
                    signals.append('止损卖出')
                    current_position = 0
                    entry_price = 0
                elif close > entry_price * (1 + self.stop_profit_pct):
                    signals.append('止盈卖出')
                    current_position = 0
                    entry_price = 0
                elif close < ma:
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
    
    def run(self, start_date=None, end_date=None):
        """运行完整策略"""
        self.load_data(start_date, end_date)
        self.calculate_ma()
        self.generate_signals()
        return self.df

# 使用示例
if __name__ == "__main__":
    strategy = MAStrategy("RB0", ma_window=20)
    result = strategy.run("2024-01-01", "2024-12-31")
    
    # 查看最近10天信号
    print(result[['日期', '收盘价', 'MA', '信号']].tail(10))
    
    # 统计信号
    print("\n信号统计：")
    print(result['信号'].value_counts())
```

## 四、回测验证

### 简单回测计算

```python
"""
回测模块
文件：backtest.py
"""

def calculate_returns(df, lot_size=10, initial_capital=100000):
    """
    计算策略收益
    
    参数：
    - df: 包含信号和价格的DataFrame
    - lot_size: 每手吨数（螺纹钢10吨）
    - initial_capital: 初始资金
    
    返回：
    - 收益统计字典
    """
    capital = initial_capital
    trades = []
    
    for i in range(len(df)):
        signal = df['信号'].iloc[i]
        close = df['收盘价'].iloc[i]
        date = df['日期'].iloc[i]
        
        if signal == '买入':
            # 假设买入1手
            cost = close * lot_size * 0.1  # 保证金10%
            if capital >= cost:
                trades.append({
                    '买入日期': date,
                    '买入价格': close,
                    '保证金': cost
                })
        
        elif signal in ['卖出', '止损卖出', '止盈卖出']:
            if len(trades) > 0 and trades[-1].get('卖出日期') is None:
                trades[-1]['卖出日期'] = date
                trades[-1]['卖出价格'] = close
                trades[-1]['卖出原因'] = signal
                # 计算盈亏
                profit = (close - trades[-1]['买入价格']) * lot_size
                trades[-1]['盈亏'] = profit
    
    # 计算统计
    total_profit = sum(t.get('盈亏', 0) for t in trades)
    win_trades = [t for t in trades if t.get('盈亏', 0) > 0]
    loss_trades = [t for t in trades if t.get('盈亏', 0) <= 0]
    
    return {
        '总盈亏': total_profit,
        '收益率': total_profit / initial_capital * 100,
        '交易次数': len([t for t in trades if t.get('卖出日期')]),
        '盈利次数': len(win_trades),
        '亏损次数': len(loss_trades),
        '胜率': len(win_trades) / len(trades) * 100 if len(trades) > 0 else 0,
        '交易记录': trades
    }
```

### 可视化回测结果

```python
"""
可视化模块
文件：visualize.py
"""

import matplotlib.pyplot as plt

def plot_strategy_result(df):
    """
    绘制策略结果图
    
    参数：
    - df: 包含价格、均线、信号的DataFrame
    """
    plt.figure(figsize=(14, 8))
    
    # 绘制价格
    plt.subplot(2, 1, 1)
    plt.plot(df['日期'], df['收盘价'], label='收盘价', color='blue')
    plt.plot(df['日期'], df['MA'], label='MA20', color='orange')
    
    # 标记买卖点
    buy_signals = df[df['信号'] == '买入']
    sell_signals = df[df['信号'].isin(['卖出', '止损卖出', '止盈卖出'])]
    
    plt.scatter(buy_signals['日期'], buy_signals['收盘价'], 
                color='red', marker='^', s=100, label='买入')
    plt.scatter(sell_signals['日期'], sell_signals['收盘价'], 
                color='green', marker='v', s=100, label='卖出')
    
    plt.legend()
    plt.title('价格走势与交易信号')
    plt.xlabel('日期')
    plt.ylabel('价格')
    
    # 绘制持仓状态
    plt.subplot(2, 1, 2)
    plt.fill_between(df['日期'], df['持仓状态'], 
                     where=df['持仓状态']==1, 
                     color='green', alpha=0.3, label='持仓')
    plt.legend()
    plt.title('持仓状态')
    plt.xlabel('日期')
    plt.ylabel('持仓')
    
    plt.tight_layout()
    plt.show()

# 使用示例
if __name__ == "__main__":
    strategy = MAStrategy("RB0")
    result = strategy.run("2024-01-01", "2024-12-31")
    plot_strategy_result(result)
```

## 五、结果分析

### 用AI分析结果

把回测结果发给AI：

```
请分析以下策略回测结果：

品种：螺纹钢
时间：2024年1月-12月
总盈亏：XXX元
收益率：XX%
胜率：XX%
交易次数：XX次

请告诉我：
1. 这个结果是否理想？
2. 有什么问题？
3. 应该怎么改进？
```

### AI分析示例回答

```
AI分析：

根据你提供的数据，策略分析如下：

1. 结果评估：
   - 收益率：如果是正收益，说明策略方向是对的
   - 胜率：如果低于40%，可能止损设置太紧
   - 交易次数：如果太多，可能震荡市频繁交易

2. 可能问题：
   - 震荡市来回止损：均线策略在震荡市容易亏损
   - 参数未优化：20日均线可能不适合这个品种
   - 止损太紧：3%止损可能容易被触发

3. 改进建议：
   - 增加过滤条件：比如要求突破幅度大于1%
   - 调整均线周期：尝试60日均线
   - 调整止损止盈：放宽止损到5%
   - 加入趋势判断：只有确认趋势后才交易
```

## 🎯 Try It Now

### 练习 1：运行策略代码

1. 复制上面的完整代码到文件 `ma_strategy.py`
2. 运行代码：`python ma_strategy.py`
3. 查看输出结果

如果不会操作，问AI：

```
请告诉我：
1. 怎么安装Python和需要的库？
2. 怎么保存和运行这个代码？
3. 每一步具体怎么操作？
```

### 练习 2：修改参数测试

尝试不同参数，看结果变化：

```python
# 修改参数重新运行
strategy1 = MAStrategy("RB0", ma_window=20)  # 20日均线
strategy2 = MAStrategy("RB0", ma_window=60)  # 60日均线

# 对比结果
result1 = strategy1.run()
result2 = strategy2.run()
```

### 练习 3：分析结果

运行后把结果发给AI，请AI分析：

```
我的策略回测结果是：
（粘贴输出结果）

请帮我分析：
1. 这个策略表现如何？
2. 有什么问题？
3. 应该怎么改进？
```

## 常见问题

### Q: 代码运行报错怎么办？

**A: 把错误信息发给AI。**

```
我运行代码时遇到错误：
（粘贴错误信息）

请帮我：
1. 解释这个错误是什么意思
2. 告诉我怎么解决
```

### Q: 数据获取失败怎么办？

**A: 可能是网络问题或库版本问题。**

尝试：
1. 检查网络连接
2. 更新AkShare：`pip install akshare --upgrade`
3. 问AI找替代数据源

### Q: 结果看起来很差怎么办？

**A: 分析原因，改进策略。**

常见原因：
1. 震荡市不适合趋势策略
2. 参数需要优化
3. 止损止盈设置不合理

## 下一章预告

你已经实现了第一个策略。但一个策略不够，需要学习更多策略类型。

下一章，我们学习 **布林带策略**：
- 布林带是什么
- 怎么用布林带交易
- 如何实现布林带策略

继续 → [布林带策略](15-bollinger-band.html)