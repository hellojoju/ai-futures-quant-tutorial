---
difficulty: "intermediate"
estimated_time: "85分钟"
---

> 🟡 **中级** | ⏱ 85 分钟

**你将学会：** 理解多品种组合的优势，学会品种相关性分析，实现简单的多品种策略。

# 多品种组合

## 为什么要多品种组合？

### 单品种的问题

```
单品种策略的风险：

1. 品种特性风险
   - 某些时期不适合该策略
   - 如震荡市不适合趋势策略

2. 流动性风险
   - 某些时期成交量下降
   - 可能无法及时买卖

3. 政策风险
   - 品种相关政策变化
   - 可能影响策略效果

4. 波动集中
   - 盈亏集中在一个品种
   - 风险过于集中
```

### 多品种的优势

| 优势 | 说明 |
|------|------|
| **分散风险** | 不同品种不同时间表现 |
| **平滑收益** | 盈亏可以相互抵消 |
| **捕捉更多机会** | 不同品种不同机会 |
| **降低单一风险** | 不依赖单一品种 |

### 多品种的挑战

```
多品种的挑战：

1. 管理复杂度
   - 需要同时监控多个品种
   - 需要更多时间精力

2. 相关性风险
   - 某些品种高度相关
   - 可能同时亏损

3. 资金分配
   - 如何分配各品种资金
   - 如何平衡风险收益

4. 参数差异
   - 不同品种可能需要不同参数
   - 优化更复杂
```

## 一、品种相关性分析

### 什么是相关性？

**相关性 = 两个品种价格变动的关联程度**

```
相关性范围：-1 到 1

相关性 = 1：完全正相关
- A涨，B也涨
- 变动方向完全一致

相关性 = 0：不相关
- A涨跌与B无关

相关性 = -1：完全负相关
- A涨，B跌
- 变动方向相反
```

### 相关性计算

```python
"""
品种相关性分析
文件：correlation.py
"""

import pandas as pd
import numpy as np
import akshare as ak

def get_price_data(symbols, start_date, end_date):
    """
    获取多个品种的价格数据
    
    参数：
    - symbols: 品种代码列表
    - start_date: 开始日期
    - end_date: 结束日期
    
    返回：
    - 收盘价DataFrame
    """
    prices = {}
    
    for symbol in symbols:
        df = ak.futures_main_sina(symbol=symbol)
        df.columns = ['日期', '开盘价', '最高价', '最低价', '收盘价', '成交量', '持仓量']
        df['日期'] = pd.to_datetime(df['日期'])
        df = df.sort_values('日期')
        df = df[(df['日期'] >= start_date) & (df['日期'] <= end_date)]
        prices[symbol] = df.set_index('日期')['收盘价']
    
    return pd.DataFrame(prices)

def calculate_correlation(price_df):
    """
    计算品种间相关性
    
    参数：
    - price_df: 价格DataFrame
    
    返回：
    - 相关性矩阵
    """
    # 计算收益率
    returns = price_df.pct_change()
    
    # 计算相关性
    correlation = returns.corr()
    
    return correlation

def plot_correlation_heatmap(correlation):
    """绘制相关性热力图"""
    import matplotlib.pyplot as plt
    import seaborn as sns
    
    plt.figure(figsize=(10, 8))
    sns.heatmap(correlation, annot=True, cmap='RdYlGn', center=0,
                fmt='.2f', square=True)
    plt.title('品种相关性矩阵')
    plt.tight_layout()
    plt.show()

# 使用示例
if __name__ == "__main__":
    # 品种列表
    symbols = ['RB0', 'HC0', 'I0', 'M0', 'AU0']  # 螺纹钢、热卷、铁矿石、豆粕、黄金
    
    # 获取数据
    prices = get_price_data(symbols, '2023-01-01', '2024-12-31')
    
    # 计算相关性
    corr = calculate_correlation(prices)
    
    print("品种相关性矩阵：")
    print(corr)
    
    # 绘制热力图
    plot_correlation_heatmap(corr)
```

### 常见品种相关性

| 品种组 | 相关性 | 原因 |
|--------|--------|------|
| 螺纹钢-热卷 | 高正相关 | 同属钢材，下游相似 |
| 螺纹钢-铁矿石 | 中正相关 | 产业链上下游 |
| 豆粕-豆油 | 中相关 | 同源产品 |
| 黄金-白银 | 高正相关 | 同属贵金属 |
| 螺纹钢-黄金 | 低相关 | 不同板块 |

### 选择组合原则

```
组合选择原则：

1. 低相关性优先
   - 选择相关性低的品种
   - 如螺纹钢 + 豆粕 + 黄金

2. 流动性好
   - 选择成交量大的品种
   - 确保能及时买卖

3. 自己熟悉
   - 选择自己了解的品种
   - 能理解价格波动原因

4. 资金适中
   - 各品种保证金要求相近
   - 便于资金分配

示例组合：
组合A（低相关性）：
- 螺纹钢（黑色系）
- 豆粕（农产品）
- 黄金（贵金属）

组合B（产业链）：
- 螺纹钢 + 铁矿石 + 焦炭（黑色产业链）

组合C（分散）：
- 螺纹钢 + 铜 + 豆粕 + 黄金（多个板块）
```

## 二、多品种策略实现

### 统一参数策略

```python
"""
多品种统一策略
文件：multi_variety_strategy.py
"""

import pandas as pd
from ma_strategy import MAStrategy
from backtest import Backtest

class MultiVarietyStrategy:
    """多品种策略"""
    
    def __init__(self, symbols, strategy_params):
        """
        参数：
        - symbols: 品种列表
        - strategy_params: 策略参数（所有品种统一）
        """
        self.symbols = symbols
        self.strategy_params = strategy_params
        self.results = {}
    
    def run(self, start_date, end_date):
        """运行多品种策略"""
        total_profit = 0
        total_trades = 0
        
        print("=" * 60)
        print("多品种策略运行")
        print("=" * 60)
        
        for symbol in self.symbols:
            print(f"\n处理 {symbol}...")
            
            # 运行策略
            strategy = MAStrategy(symbol, **self.strategy_params)
            result = strategy.run(start_date, end_date)
            
            # 回测
            backtest = Backtest()
            backtest_result = backtest.run(result)
            
            # 记录结果
            self.results[symbol] = {
                '收益率': backtest_result['收益率'],
                '胜率': backtest_result['胜率'],
                '盈亏比': backtest_result['盈亏比'],
                '交易次数': backtest_result['交易次数'],
                '总盈亏': backtest_result['总盈亏']
            }
            
            total_profit += backtest_result['总盈亏']
            total_trades += backtest_result['交易次数']
            
            print(f"  收益率: {backtest_result['收益率']:.2f}%")
            print(f"  胜率: {backtest_result['胜率']:.2f}%")
        
        # 汇总
        print("\n" + "=" * 60)
        print("汇总结果")
        print("=" * 60)
        print(f"总交易次数: {total_trades}")
        print(f"总盈亏: {total_profit:.2f} 元")
        
        return self.results
    
    def analyze_results(self):
        """分析各品种结果"""
        if not self.results:
            print("请先运行策略")
            return
        
        print("\n" + "=" * 60)
        print("各品种表现对比")
        print("=" * 60)
        
        df = pd.DataFrame(self.results).T
        df = df.sort_values('收益率', ascending=False)
        
        print(df)
        
        # 分析
        best = df['收益率'].idxmax()
        worst = df['收益率'].idxmin()
        
        print(f"\n最佳品种: {best} ({df.loc[best, '收益率']:.2f}%)")
        print(f"最差品种: {worst} ({df.loc[worst, '收益率']:.2f}%)")
        print(f"平均收益: {df['收益率'].mean():.2f}%")
        print(f"收益率标准差: {df['收益率'].std():.2f}%")

# 使用示例
if __name__ == "__main__":
    symbols = ['RB0', 'M0', 'AU0']  # 螺纹钢、豆粕、黄金
    params = {
        'ma_window': 20,
        'stop_loss_pct': 0.03,
        'stop_profit_pct': 0.05
    }
    
    strategy = MultiVarietyStrategy(symbols, params)
    results = strategy.run("2023-01-01", "2024-12-31")
    strategy.analyze_results()
```

### 差异化参数策略

```python
"""
多品种差异化参数策略
不同品种可以使用不同参数
"""

class AdaptiveMultiStrategy:
    """自适应多品种策略"""
    
    def __init__(self, symbol_params):
        """
        参数：
        - symbol_params: 字典，{品种: 参数}
        """
        self.symbol_params = symbol_params
        self.results = {}
    
    def run(self, start_date, end_date):
        """运行策略"""
        for symbol, params in self.symbol_params.items():
            strategy = MAStrategy(symbol, **params)
            result = strategy.run(start_date, end_date)
            
            backtest = Backtest()
            backtest_result = backtest.run(result)
            
            self.results[symbol] = backtest_result
        
        return self.results
    
    def print_results(self):
        """打印结果"""
        print("各品种表现：")
        for symbol, result in self.results.items():
            print(f"\n{symbol}:")
            print(f"  参数: {self.symbol_params[symbol]}")
            print(f"  收益率: {result['收益率']:.2f}%")
            print(f"  胜率: {result['胜率']:.2f}%")

# 使用示例
if __name__ == "__main__":
    # 不同品种使用不同参数
    symbol_params = {
        'RB0': {'ma_window': 20, 'stop_loss_pct': 0.03, 'stop_profit_pct': 0.05},
        'M0': {'ma_window': 30, 'stop_loss_pct': 0.02, 'stop_profit_pct': 0.04},  # 豆粕波动小
        'I0': {'ma_window': 20, 'stop_loss_pct': 0.05, 'stop_profit_pct': 0.08},  # 铁矿石波动大
    }
    
    strategy = AdaptiveMultiStrategy(symbol_params)
    results = strategy.run("2023-01-01", "2024-12-31")
    strategy.print_results()
```

## 三、资金分配

### 等权分配

```
等权分配：

假设资金10万，3个品种：
- 每个品种分配 10万 / 3 = 3.3万
- 每个品种交易手数相近

优点：
- 简单易操作
- 分散均匀

缺点：
- 未考虑品种风险差异
- 未考虑品种表现差异
```

### 风险平价

```
风险平价：

让每个品种的风险贡献相等

波动大的品种 → 小仓位
波动小的品种 → 大仓位

公式：
仓位 = 目标风险 / 品种波动率

例子：
- 铁矿石波动率 20% → 仓位 = 5% / 20% = 0.25
- 豆粕波动率 10% → 仓位 = 5% / 10% = 0.5

实现较复杂，新手可以先用等权分配。
```

### 简单资金分配代码

```python
def calculate_position_size(capital, symbol_prices, risk_per_trade=0.02):
    """
    计算各品种仓位
    
    参数：
    - capital: 总资金
    - symbol_prices: 各品种当前价格
    - risk_per_trade: 每笔交易风险比例
    
    返回：
    - 各品种手数字典
    """
    positions = {}
    
    # 等权分配
    per_symbol_capital = capital / len(symbol_prices)
    
    for symbol, price in symbol_prices.items():
        # 简单计算：每手保证金约价格*10*10%
        margin_per_lot = price * 10 * 0.1
        
        # 可买手数
        lots = int(per_symbol_capital / margin_per_lot)
        
        positions[symbol] = lots
    
    return positions
```

## 四、组合效果评估

### 组合指标

```python
def evaluate_portfolio(results, initial_capital):
    """
    评估组合效果
    
    参数：
    - results: 各品种结果
    - initial_capital: 初始资金
    
    返回：
    - 组合评估指标
    """
    # 总收益
    total_profit = sum(r['总盈亏'] for r in results.values())
    
    # 收益率
    portfolio_return = total_profit / initial_capital * 100
    
    # 各品种收益
    returns = [r['收益率'] for r in results.values()]
    
    # 分散效果
    # 如果各品种收益差异大，说明分散效果好
    return_std = np.std(returns)
    
    # 盈利品种占比
    profitable = sum(1 for r in results.values() if r['收益率'] > 0)
    profitable_ratio = profitable / len(results) * 100
    
    return {
        '组合收益率': portfolio_return,
        '总盈亏': total_profit,
        '盈利品种占比': profitable_ratio,
        '收益分散度': return_std
    }
```

### 对比单品种

```python
def compare_single_vs_portfolio(single_result, portfolio_result):
    """
    对比单品种与组合
    
    参数：
    - single_result: 单品种结果
    - portfolio_result: 组合结果
    """
    print("=" * 60)
    print("单品种 vs 组合对比")
    print("=" * 60)
    
    print("\n单品种表现：")
    print(f"  收益率: {single_result['收益率']:.2f}%")
    print(f"  最大回撤: {single_result['最大回撤']:.2f}%")
    
    print("\n组合表现：")
    print(f"  收益率: {portfolio_result['组合收益率']:.2f}%")
    print(f"  盈利品种占比: {portfolio_result['盈利品种占比']:.1f}%")
    
    # 分析
    if portfolio_result['盈利品种占比'] > 50:
        print("\n✅ 组合中多数品种盈利，分散效果较好")
    else:
        print("\n⚠️ 组合中多数品种亏损，需要优化品种选择")
```

## 🎯 Try It Now

### 练习 1：计算品种相关性

```python
from correlation import get_price_data, calculate_correlation

symbols = ['RB0', 'M0', 'AU0', 'I0']
prices = get_price_data(symbols, '2023-01-01', '2024-12-31')
corr = calculate_correlation(prices)
print(corr)
```

### 练习 2：运行多品种策略

```python
from multi_variety_strategy import MultiVarietyStrategy

symbols = ['RB0', 'M0']
params = {'ma_window': 20, 'stop_loss_pct': 0.03}

strategy = MultiVarietyStrategy(symbols, params)
results = strategy.run("2024-01-01", "2024-12-31")
strategy.analyze_results()
```

### 练习 3：用AI分析组合

```
我的多品种组合测试结果：

螺纹钢：收益率5%
豆粕：收益率3%
黄金：收益率-2%

请帮我分析：
1. 这个组合表现如何？
2. 品种选择是否合理？
3. 有什么改进建议？
```

## 常见问题

### Q: 多品种组合需要更多资金吗？

**A: 是的，但可以控制。**

- 可以每个品种只做1手
- 根据资金选择品种数量
- 新手建议2-3个品种

### Q: 如何选择组合品种？

**A: 选择低相关性品种。**

- 不同板块（黑色、农产品、贵金属）
- 相关性低（<0.5）
- 流动性好

### Q: 组合会降低收益吗？

**A: 可能降低单边收益，但降低风险。**

- 好的时候不如单品种满仓
- 差的时候比单品种安全
- 长期更稳定

## 下一章预告

你已经掌握多品种组合了。下一章学习如何用Python自动化整个交易流程。

下一章，我们学习 **Python自动化**：
- 自动获取数据
- 自动生成信号
- 自动发送提醒

继续 → [Python自动化](21-python-automation.html)