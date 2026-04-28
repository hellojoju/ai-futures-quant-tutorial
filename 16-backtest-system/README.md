---
difficulty: "intermediate"
estimated_time: "100分钟"
---

> 🟡 **中级** | ⏱ 100 分钟

**你将学会：** 构建完整的回测系统，计算关键收益指标，判断策略是否值得实盘。

# 回测系统

## 为什么需要回测？

**回测 = 用历史数据验证策略效果**

```
不回测的风险：
1. 直接实盘 → 可能亏损
2. 不知道策略效果 → 没有信心
3. 没有数据支撑 → 无法改进

回测的价值：
1. 验证策略逻辑 → 是否正确
2. 了解收益风险 → 是否可接受
3. 发现问题 → 改进方向
```

## 一、回测流程

### 完整流程

```
流程图：

┌─────────────────┐
│  1. 数据准备    │ 获取历史价格数据
└────────┬────────┘
         │
┌────────▼────────┐
│  2. 策略运行    │ 在历史数据上运行策略
└────────┬────────┘
         │
┌────────▼────────┐
│  3. 交易记录    │ 记录每次买入卖出
└────────┬────────┘
         │
┌────────▼────────┐
│  4. 收益计算    │ 计算盈亏和各项指标
└────────┬────────┘
         │
┌────────▼────────┐
│  5. 结果分析    │ 分析优缺点
└────────┬────────┘
         │
┌────────▼────────┐
│  6. 决策判断    │ 是否实盘？如何改进？
└─────────────────┘
```

### 各步骤详解

```
步骤 1：数据准备

需要：
- 品种历史价格（日线）
- 时间跨度足够长（至少1年）
- 数据完整无缺失

步骤 2：策略运行

需要：
- 策略代码
- 参数设置
- 信号生成逻辑

步骤 3：交易记录

需要：
- 每次买入时间、价格
- 每次卖出时间、价格、原因
- 持仓时长

步骤 4：收益计算

需要计算：
- 总收益、收益率
- 最大回撤、最大盈利
- 胜率、盈亏比
- 夏普比率等

步骤 5：结果分析

需要：
- 分析盈亏原因
- 分析参数敏感性
- 分析不同行情表现

步骤 6：决策判断

需要：
- 结果是否可接受
- 是否需要改进
- 是否实盘尝试
```

## 二、回测系统实现

### 简单回测框架

```python
"""
回测系统核心模块
文件：backtest.py
"""

import pandas as pd
import numpy as np

class Backtest:
    """回测系统"""
    
    def __init__(self, initial_capital=100000, lot_size=10, margin_rate=0.1,
                 commission_per_lot=2, slippage_per_ton=1):
        """
        参数：
        - initial_capital: 初始资金
        - lot_size: 每手吨数
        - margin_rate: 保证金比例
        - commission_per_lot: 每手手续费
        - slippage_per_ton: 每吨滑点
        """
        self.initial_capital = initial_capital
        self.lot_size = lot_size
        self.margin_rate = margin_rate
        self.commission = commission_per_lot
        self.slippage = slippage_per_ton
        
        self.trades = []
        self.capital_curve = []
    
    def run(self, df, signal_column='信号', price_column='收盘价'):
        """
        运行回测
        
        参数：
        - df: 包含信号和价格的数据
        - signal_column: 信号列名
        - price_column: 价格列名
        
        返回：
        - 回测结果字典
        """
        capital = self.initial_capital
        position = 0  # 持仓手数
        entry_price = 0
        entry_date = None
        
        self.trades = []
        self.capital_curve = [capital]
        
        for i in range(len(df)):
            signal = df[signal_column].iloc[i]
            price = df[price_column].iloc[i]
            date = df['日期'].iloc[i] if '日期' in df.columns else i
            
            # 买入信号
            if signal == '买入' and position == 0:
                # 计算成本
                margin_needed = price * self.lot_size * self.margin_rate
                commission = self.commission
                slippage_cost = self.slippage * self.lot_size
                
                if capital >= margin_needed:
                    position = 1
                    entry_price = price
                    entry_date = date
                    capital -= (commission + slippage_cost)  # 扣除成本
                    
                    self.trades.append({
                        '买入日期': date,
                        '买入价格': price + self.slippage,  # 实际买入价
                        '手续费': commission,
                        '滑点成本': slippage_cost
                    })
            
            # 卖出信号
            elif signal in ['卖出', '止损卖出', '止盈卖出'] and position > 0:
                # 计算收益
                actual_sell_price = price - self.slippage  # 实际卖出价
                profit = (actual_sell_price - entry_price) * self.lot_size * position
                commission = self.commission
                slippage_cost = self.slippage * self.lot_size
                
                capital += profit - commission - slippage_cost
                
                # 更新交易记录
                if len(self.trades) > 0:
                    last_trade = self.trades[-1]
                    last_trade['卖出日期'] = date
                    last_trade['卖出价格'] = actual_sell_price
                    last_trade['卖出原因'] = signal
                    last_trade['持仓天数'] = (date - entry_date).days if hasattr(date, 'days') else 0
                    last_trade['盈亏'] = profit - commission * 2 - slippage_cost * 2
                    last_trade['收益率'] = (actual_sell_price - entry_price) / entry_price * 100
                
                position = 0
                entry_price = 0
                entry_date = None
            
            # 记录资金曲线
            self.capital_curve.append(capital)
        
        # 计算结果
        return self._calculate_results()
    
    def _calculate_results(self):
        """计算回测结果"""
        # 完成的交易
        completed_trades = [t for t in self.trades if '卖出日期' in t]
        
        if len(completed_trades) == 0:
            return {
                '总盈亏': 0,
                '收益率': 0,
                '交易次数': 0,
                '胜率': 0,
                '最大回撤': 0,
                '夏普比率': 0
            }
        
        # 总盈亏
        total_profit = sum(t['盈亏'] for t in completed_trades)
        
        # 收益率
        return_rate = total_profit / self.initial_capital * 100
        
        # 胜率
        win_trades = [t for t in completed_trades if t['盈亏'] > 0]
        win_rate = len(win_trades) / len(completed_trades) * 100
        
        # 平均盈亏
        avg_win = np.mean([t['盈亏'] for t in win_trades]) if win_trades else 0
        avg_loss = np.mean([t['盈亏'] for t in completed_trades if t['盈亏'] <= 0]) if len(win_trades) < len(completed_trades) else 0
        
        # 盈亏比
        profit_loss_ratio = abs(avg_win / avg_loss) if avg_loss != 0 else 0
        
        # 最大回撤
        capital_array = np.array(self.capital_curve)
        peak = np.maximum.accumulate(capital_array)
        drawdown = (peak - capital_array) / peak * 100
        max_drawdown = np.max(drawdown)
        
        # 夏普比率（简化版）
        if len(completed_trades) > 1:
            returns = [t['收益率'] for t in completed_trades]
            sharpe = np.mean(returns) / np.std(returns) if np.std(returns) != 0 else 0
        else:
            sharpe = 0
        
        return {
            '总盈亏': total_profit,
            '收益率': return_rate,
            '交易次数': len(completed_trades),
            '盈利次数': len(win_trades),
            '亏损次数': len(completed_trades) - len(win_trades),
            '胜率': win_rate,
            '平均盈利': avg_win,
            '平均亏损': avg_loss,
            '盈亏比': profit_loss_ratio,
            '最大回撤': max_drawdown,
            '夏普比率': sharpe,
            '交易记录': completed_trades,
            '资金曲线': self.capital_curve
        }
```

### 使用示例

```python
"""
回测使用示例
"""

from backtest import Backtest
from ma_strategy import MAStrategy

# 创建策略
strategy = MAStrategy("RB0", ma_window=20)
result = strategy.run("2023-01-01", "2024-12-31")

# 创建回测系统
backtest = Backtest(
    initial_capital=100000,  # 10万初始资金
    lot_size=10,             # 螺纹钢每手10吨
    margin_rate=0.1,         # 10%保证金
    commission_per_lot=2,    # 每手2元手续费
    slippage_per_ton=1       # 每吨1元滑点
)

# 运行回测
backtest_result = backtest.run(result)

# 输出结果
print("=" * 50)
print("回测结果")
print("=" * 50)
print(f"总盈亏: {backtest_result['总盈亏']:.2f} 元")
print(f"收益率: {backtest_result['收益率']:.2f}%")
print(f"交易次数: {backtest_result['交易次数']}")
print(f"胜率: {backtest_result['胜率']:.2f}%")
print(f"盈亏比: {backtest_result['盈亏比']:.2f}")
print(f"最大回撤: {backtest_result['最大回撤']:.2f}%")
print(f"夏普比率: {backtest_result['夏普比率']:.2f}")
print("=" * 50)
```

## 三、关键指标详解

### 收益指标

| 指标 | 说明 | 计算方式 | 好的范围 |
|------|------|----------|----------|
| **总盈亏** | 总收益金额 | 所有交易盈亏之和 | 正数 |
| **收益率** | 收益百分比 | 总盈亏/初始资金 | > 0% |
| **年化收益** | 年收益率 | 收益率/年数 | > 10% |

### 风险指标

| 指标 | 说明 | 计算方式 | 好的范围 |
|------|------|----------|----------|
| **最大回撤** | 最大亏损幅度 | 最高点到最低点的跌幅 | < 20% |
| **夏普比率** | 风险调整收益 | 收益/波动率 | > 1 |
| **波动率** | 收益波动程度 | 收益的标准差 | 适中 |

### 交易统计

| 指标 | 说明 | 好的范围 |
|------|------|----------|
| **胜率** | 盈利交易比例 | > 40% |
| **盈亏比** | 平均盈利/平均亏损 | > 1.5 |
| **平均持仓天数** | 每笔交易持仓时长 | 视策略类型 |
| **交易频率** | 每年交易次数 | 适中（太多太少都不好） |

### 指标解读

```
如何解读指标：

1. 收益率
   - 正收益：策略方向正确
   - 收益率越高越好
   - 但要结合风险看

2. 胜率
   - 高胜率不一定好（可能每次赚小钱）
   - 低胜率不一定差（可能每次赚大钱）
   - 要结合盈亏比看

3. 盈亏比
   - 盈亏比 > 1：平均盈利大于平均亏损
   - 盈亏比越高越好
   - 低盈亏比需要高胜率配合

4. 最大回撤
   - 回撤太大：风险高
   - 回撤适中：可接受
   - 回撤大小要和收益率匹配

5. 夏普比率
   - 夏普 > 1：收益风险比好
   - 夏普 > 2：非常优秀
   - 夏普 < 0：策略亏损
```

## 四、结果可视化

### 资金曲线图

```python
"""
可视化模块
文件：visualize.py
"""

import matplotlib.pyplot as plt
import pandas as pd

def plot_capital_curve(backtest_result):
    """绘制资金曲线"""
    plt.figure(figsize=(12, 6))
    
    capital = backtest_result['资金曲线']
    plt.plot(capital, label='账户资金', color='blue')
    
    # 标记初始资金
    plt.axhline(y=capital[0], color='gray', linestyle='--', label='初始资金')
    
    # 标记最高和最低
    max_capital = max(capital)
    min_capital = min(capital)
    plt.axhline(y=max_capital, color='green', linestyle=':', label=f'最高: {max_capital:.0f}')
    plt.axhline(y=min_capital, color='red', linestyle=':', label=f'最低: {min_capital:.0f}')
    
    plt.legend()
    plt.title('资金曲线')
    plt.xlabel('交易日')
    plt.ylabel('资金')
    plt.grid(True, alpha=0.3)
    
    plt.show()

def plot_trade_distribution(backtest_result):
    """绘制盈亏分布"""
    trades = backtest_result['交易记录']
    
    profits = [t['盈亏'] for t in trades]
    
    plt.figure(figsize=(10, 6))
    
    # 盈亏柱状图
    colors = ['green' if p > 0 else 'red' for p in profits]
    plt.bar(range(len(profits)), profits, color=colors)
    
    plt.axhline(y=0, color='black', linestyle='-')
    
    plt.title('每笔交易盈亏')
    plt.xlabel('交易序号')
    plt.ylabel('盈亏金额')
    plt.grid(True, alpha=0.3)
    
    plt.show()

def plot_summary(backtest_result):
    """绘制结果摘要"""
    fig, axes = plt.subplots(2, 2, figsize=(12, 10))
    
    # 资金曲线
    ax1 = axes[0, 0]
    ax1.plot(backtest_result['资金曲线'])
    ax1.set_title('资金曲线')
    ax1.set_xlabel('交易日')
    ax1.set_ylabel('资金')
    
    # 盈亏分布
    ax2 = axes[0, 1]
    profits = [t['盈亏'] for t in backtest_result['交易记录']]
    colors = ['green' if p > 0 else 'red' for p in profits]
    ax2.bar(range(len(profits)), profits, color=colors)
    ax2.set_title('交易盈亏分布')
    ax2.set_xlabel('交易序号')
    ax2.set_ylabel('盈亏')
    
    # 持仓天数分布
    ax3 = axes[1, 0]
    days = [t['持仓天数'] for t in backtest_result['交易记录']]
    ax3.hist(days, bins=20, color='blue', alpha=0.7)
    ax3.set_title('持仓天数分布')
    ax3.set_xlabel('天数')
    ax3.set_ylabel('次数')
    
    # 关键指标
    ax4 = axes[1, 1]
    metrics = ['收益率', '胜率', '盈亏比', '最大回撤']
    values = [
        backtest_result['收益率'],
        backtest_result['胜率'],
        backtest_result['盈亏比'],
        backtest_result['最大回撤']
    ]
    ax4.bar(metrics, values, color=['blue', 'green', 'orange', 'red'])
    ax4.set_title('关键指标')
    ax4.set_ylabel('数值')
    
    plt.tight_layout()
    plt.show()
```

## 五、判断策略是否可用

### 判断标准

| 情况 | 判断 | 建议 |
|------|------|------|
| 收益率 > 20%, 回撤 < 15% | 好 | 可以实盘尝试 |
| 收益率 > 10%, 回撤 < 20% | 一般 | 可以尝试，但注意风险 |
| 收益率 > 0%, 回撤 < 30% | 可接受 | 小资金尝试 |
| 收益率 < 0% | 差 | 不建议实盘 |
| 回撤 > 40% | 风险大 | 不建议实盘 |

### 用AI判断

把回测结果发给AI：

```
请帮我判断这个策略是否值得实盘：

回测结果：
- 收益率：XX%
- 胜率：XX%
- 盈亏比：XX
- 最大回撤：XX%
- 夏普比率：XX
- 交易次数：XX

请告诉我：
1. 这个策略整体表现如何？
2. 有什么风险需要注意？
3. 是否值得实盘尝试？
4. 如果实盘，建议用多少资金？
```

### 注意回测陷阱

```
回测陷阱：

1. 过拟合
   - 参数调到历史最优，但未来失效
   - 解决：不要过度优化，用简单参数

2. 幸存者偏差
   - 只测试成功的品种
   - 解决：测试多个品种

3. 未来数据
   - 用了当时不可能知道的信息
   - 解决：确保只用当时可得数据

4. 忽略成本
   - 不算手续费、滑点
   - 解决：回测必须包含成本

5. 时间太短
   - 只测试几个月
   - 解决：至少测试1年以上
```

## 🎯 Try It Now

### 练习 1：运行完整回测

把前面的策略代码和回测代码组合运行：

```python
from ma_strategy import MAStrategy
from backtest import Backtest

strategy = MAStrategy("RB0")
result = strategy.run("2023-01-01", "2024-12-31")

backtest = Backtest()
backtest_result = backtest.run(result)

# 打印结果
for key, value in backtest_result.items():
    if key not in ['交易记录', '资金曲线']:
        print(f"{key}: {value}")
```

### 练习 2：分析回测结果

把结果发给AI分析：

```
我的回测结果是：
（粘贴所有指标）

请帮我：
1. 解释每个指标的含义
2. 判断策略是否值得实盘
3. 指出可能的问题
```

### 练习 3：不同品种对比

测试不同品种，看哪个更适合：

```python
symbols = ["RB0", "M0", "I0"]  # 螺纹钢、豆粕、铁矿石

for symbol in symbols:
    strategy = MAStrategy(symbol)
    result = strategy.run("2023-01-01", "2024-12-31")
    backtest = Backtest()
    backtest_result = backtest.run(result)
    
    print(f"\n{symbol} 回测结果：")
    print(f"收益率: {backtest_result['收益率']:.2f}%")
    print(f"胜率: {backtest_result['胜率']:.2f}%")
```

## 常见问题

### Q: 回测收益很好，实盘一定好吗？

**A: 不一定，回测有局限性。**

回测只是历史表现，不代表未来：
- 市场可能变化
- 参数可能失效
- 实盘有更多不确定性

### Q: 回测结果很差怎么办？

**A: 分析原因，改进策略。**

可能原因：
1. 策略逻辑有问题
2. 参数不适合
3. 行情不适合这个策略
4. 成本太高

### Q: 回测时间多长合适？

**A: 至少1年，最好2-3年。**

太短：数据不足，结果不可靠
太长：太久前的数据可能不相关

## 下一章预告

你已经掌握回测系统了。下一步，学习如何优化策略参数。

下一章，我们学习 **参数优化**：
- 什么是参数优化
- 如何正确优化
- 避免过拟合陷阱

继续 → [参数优化](17-parameter-optimization.html)