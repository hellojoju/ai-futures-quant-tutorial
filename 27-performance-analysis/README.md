---
difficulty: "advanced"
estimated_time: "75分钟"
---

> 🔴 **高级** | ⏱ 75 分钟

**你将学会：** 分析实盘交易数据，评估策略表现，识别改进方向。

# 实盘数据分析

## 一、交易记录分析

### 数据收集

```python
"""
交易记录分析
文件：trade_analysis.py
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
from datetime import datetime

class TradeAnalyzer:
    """交易记录分析"""
    
    def __init__(self, trade_file='trades.csv'):
        """
        参数：
        - trade_file: 交易记录文件
        """
        self.trades = pd.read_csv(trade_file)
        self.trades['日期'] = pd.to_datetime(self.trades['日期'])
    
    def basic_statistics(self):
        """基础统计"""
        print("=" * 60)
        print("交易统计")
        print("=" * 60)
        
        # 总交易次数
        total = len(self.trades)
        print(f"总交易次数: {total}")
        
        # 盈利交易
        profitable = self.trades[self.trades['盈亏'] > 0]
        loss = self.trades[self.trades['盈亏'] <= 0]
        
        print(f"盈利次数: {len(profitable)}")
        print(f"亏损次数: {len(loss)}")
        
        # 胜率
        win_rate = len(profitable) / total * 100 if total > 0 else 0
        print(f"胜率: {win_rate:.2f}%")
        
        # 平均盈亏
        avg_profit = profitable['盈亏'].mean() if len(profitable) > 0 else 0
        avg_loss = loss['盈亏'].mean() if len(loss) > 0 else 0
        print(f"平均盈利: {avg_profit:.2f}")
        print(f"平均亏损: {avg_loss:.2f}")
        
        # 盈亏比
        profit_loss_ratio = abs(avg_profit / avg_loss) if avg_loss != 0 else 0
        print(f"盈亏比: {profit_loss_ratio:.2f}")
        
        # 总盈亏
        total_profit = self.trades['盈亏'].sum()
        print(f"总盈亏: {total_profit:.2f}")
        
        return {
            '总交易次数': total,
            '盈利次数': len(profitable),
            '亏损次数': len(loss),
            '胜率': win_rate,
            '平均盈利': avg_profit,
            '平均亏损': avg_loss,
            '盈亏比': profit_loss_ratio,
            '总盈亏': total_profit
        }
    
    def time_analysis(self):
        """时间分析"""
        print("\n" + "=" * 60)
        print("时间分析")
        print("=" * 60)
        
        # 按月份统计
        self.trades['月份'] = self.trades['日期'].dt.to_period('M')
        monthly = self.trades.groupby('月份').agg({
            '盈亏': ['sum', 'count']
        })
        
        print("\n月度统计:")
        print(monthly)
        
        # 按星期统计
        self.trades['星期'] = self.trades['日期'].dt.dayofweek
        weekday_names = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
        
        weekday_stats = self.trades.groupby('星期').agg({
            '盈亏': ['sum', 'count', lambda x: (x > 0).sum() / len(x) * 100]
        })
        
        print("\n按星期统计:")
        for i, row in weekday_stats.iterrows():
            print(f"{weekday_names[i]}: 交易{row[1]}次, 胜率{row[2]:.1f}%, 盈亏{row[0]:.0f}")
    
    def variety_analysis(self):
        """品种分析"""
        print("\n" + "=" * 60)
        print("品种分析")
        print("=" * 60)
        
        if '品种' not in self.trades.columns:
            print("无品种信息")
            return
        
        variety_stats = self.trades.groupby('品种').agg({
            '盈亏': ['sum', 'count', lambda x: (x > 0).sum() / len(x) * 100]
        })
        
        for variety, row in variety_stats.iterrows():
            print(f"{variety}: 交易{row[1]}次, 胜率{row[2]:.1f}%, 盈亏{row[0]:.0f}")
    
    def drawdown_analysis(self):
        """回撤分析"""
        print("\n" + "=" * 60)
        print("回撤分析")
        print("=" * 60)
        
        # 计算累计收益
        self.trades = self.trades.sort_values('日期')
        self.trades['累计盈亏'] = self.trades['盈亏'].cumsum()
        
        # 计算回撤
        peak = self.trades['累计盈亏'].expanding().max()
        drawdown = peak - self.trades['累计盈亏']
        
        max_drawdown = drawdown.max()
        max_drawdown_date = self.trades.loc[drawdown.idxmax(), '日期']
        
        print(f"最大回撤: {max_drawdown:.2f}")
        print(f"最大回撤日期: {max_drawdown_date}")
        
        # 回撤分布
        print(f"平均回撤: {drawdown.mean():.2f}")
        print(f"回撤次数: {(drawdown > 0).sum()}")
```

### 盈亏曲线绘制

```python
class PerformanceVisualizer:
    """表现可视化"""
    
    def __init__(self, trades):
        self.trades = trades
    
    def plot_equity_curve(self):
        """绘制资金曲线"""
        plt.figure(figsize=(12, 6))
        
        # 累计收益
        cumulative = self.trades['盈亏'].cumsum()
        plt.plot(self.trades['日期'], cumulative, label='累计盈亏', color='blue')
        
        # 峰值
        peak = cumulative.expanding().max()
        plt.plot(self.trades['日期'], peak, '--', label='峰值', color='gray', alpha=0.5)
        
        plt.axhline(y=0, color='black', linestyle='-', alpha=0.3)
        plt.legend()
        plt.title('资金曲线')
        plt.xlabel('日期')
        plt.ylabel('盈亏')
        plt.grid(True, alpha=0.3)
        plt.show()
    
    def plot_profit_distribution(self):
        """绘制盈亏分布"""
        plt.figure(figsize=(10, 6))
        
        profits = self.trades['盈亏']
        
        plt.hist(profits, bins=30, edgecolor='black', alpha=0.7)
        plt.axvline(x=0, color='red', linestyle='--', label='盈亏平衡')
        plt.axvline(x=profits.mean(), color='green', linestyle='-', label=f'平均: {profits.mean():.0f}')
        
        plt.legend()
        plt.title('盈亏分布')
        plt.xlabel('盈亏')
        plt.ylabel('次数')
        plt.grid(True, alpha=0.3)
        plt.show()
    
    def plot_monthly_returns(self):
        """绘制月度收益"""
        self.trades['月份'] = self.trades['日期'].dt.to_period('M')
        monthly = self.trades.groupby('月份')['盈亏'].sum()
        
        plt.figure(figsize=(12, 6))
        
        colors = ['green' if x > 0 else 'red' for x in monthly]
        plt.bar(range(len(monthly)), monthly, color=colors)
        
        plt.axhline(y=0, color='black', linestyle='-')
        plt.xticks(range(len(monthly)), [str(m) for m in monthly.index], rotation=45)
        
        plt.title('月度收益')
        plt.xlabel('月份')
        plt.ylabel('盈亏')
        plt.grid(True, alpha=0.3)
        plt.tight_layout()
        plt.show()
```

## 二、策略表现评估

### 关键指标

```python
class StrategyEvaluator:
    """策略评估"""
    
    def __init__(self, trades, initial_capital=100000):
        self.trades = trades
        self.initial_capital = initial_capital
    
    def calculate_metrics(self):
        """计算关键指标"""
        metrics = {}
        
        # 总收益率
        total_return = self.trades['盈亏'].sum() / self.initial_capital
        metrics['总收益率'] = total_return * 100
        
        # 年化收益率
        days = (self.trades['日期'].max() - self.trades['日期'].min()).days
        years = days / 365 if days > 0 else 1
        annual_return = (1 + total_return) ** (1 / years) - 1
        metrics['年化收益率'] = annual_return * 100
        
        # 最大回撤
        cumulative = self.trades['盈亏'].cumsum()
        peak = cumulative.expanding().max()
        drawdown = (peak - cumulative) / (self.initial_capital + peak)
        max_drawdown = drawdown.max()
        metrics['最大回撤'] = max_drawdown * 100
        
        # 夏普比率
        returns = self.trades['盈亏'] / self.initial_capital
        sharpe = returns.mean() / returns.std() * np.sqrt(252) if returns.std() > 0 else 0
        metrics['夏普比率'] = sharpe
        
        # 胜率
        win_rate = (self.trades['盈亏'] > 0).sum() / len(self.trades) * 100
        metrics['胜率'] = win_rate
        
        # 盈亏比
        avg_win = self.trades[self.trades['盈亏'] > 0]['盈亏'].mean()
        avg_loss = self.trades[self.trades['盈亏'] <= 0]['盈亏'].mean()
        profit_loss_ratio = abs(avg_win / avg_loss) if avg_loss != 0 else 0
        metrics['盈亏比'] = profit_loss_ratio
        
        # 交易频率
        trading_days = len(self.trades['日期'].dt.date.unique())
        trades_per_day = len(self.trades) / trading_days if trading_days > 0 else 0
        metrics['日均交易次数'] = trades_per_day
        
        return metrics
    
    def print_report(self):
        """打印报告"""
        metrics = self.calculate_metrics()
        
        print("=" * 60)
        print("策略表现评估报告")
        print("=" * 60)
        
        for key, value in metrics.items():
            if '率' in key or '比' in key:
                print(f"{key}: {value:.2f}")
            else:
                print(f"{key}: {value:.2f}")
        
        # 评级
        print("\n" + "=" * 60)
        print("策略评级")
        print("=" * 60)
        
        score = 0
        
        # 收益率评分
        if metrics['年化收益率'] > 20:
            score += 2
            print("收益率: ⭐⭐ 优秀")
        elif metrics['年化收益率'] > 10:
            score += 1
            print("收益率: ⭐ 良好")
        else:
            print("收益率: 一般")
        
        # 风险评分
        if metrics['最大回撤'] < 10:
            score += 2
            print("风险控制: ⭐⭐ 优秀")
        elif metrics['最大回撤'] < 20:
            score += 1
            print("风险控制: ⭐ 良好")
        else:
            print("风险控制: 需改进")
        
        # 胜率评分
        if metrics['胜率'] > 50:
            score += 1
            print("胜率: ⭐ 良好")
        else:
            print("胜率: 需改进")
        
        # 总评
        if score >= 4:
            print(f"\n总评: ⭐⭐⭐ 优秀策略（得分: {score}/5）")
        elif score >= 2:
            print(f"\n总评: ⭐⭐ 良好策略（得分: {score}/5）")
        else:
            print(f"\n总评: ⭐ 需改进（得分: {score}/5）")
```

## 三、改进方向识别

### 问题诊断

```python
class ProblemDiagnoser:
    """问题诊断"""
    
    def __init__(self, trades):
        self.trades = trades
    
    def diagnose(self):
        """诊断问题"""
        problems = []
        suggestions = []
        
        # 1. 胜率过低
        win_rate = (self.trades['盈亏'] > 0).sum() / len(self.trades) * 100
        if win_rate < 40:
            problems.append(f"胜率过低: {win_rate:.1f}%")
            suggestions.append("建议: 改进入场条件，增加信号过滤")
        
        # 2. 盈亏比过低
        avg_win = self.trades[self.trades['盈亏'] > 0]['盈亏'].mean()
        avg_loss = self.trades[self.trades['盈亏'] <= 0]['盈亏'].mean()
        pl_ratio = abs(avg_win / avg_loss) if avg_loss != 0 else 0
        
        if pl_ratio < 1.5:
            problems.append(f"盈亏比过低: {pl_ratio:.2f}")
            suggestions.append("建议: 调整止盈止损比例，让利润奔跑")
        
        # 3. 最大单笔亏损过大
        max_loss = self.trades['盈亏'].min()
        avg_profit = self.trades['盈亏'].mean()
        
        if max_loss < -abs(avg_profit) * 3:
            problems.append(f"最大单笔亏损过大: {max_loss:.0f}")
            suggestions.append("建议: 加强止损纪律，控制单笔风险")
        
        # 4. 交易频率问题
        trading_days = len(self.trades['日期'].dt.date.unique())
        trades_per_day = len(self.trades) / trading_days if trading_days > 0 else 0
        
        if trades_per_day > 5:
            problems.append(f"交易频率过高: {trades_per_day:.1f}次/天")
            suggestions.append("建议: 增加信号过滤条件，减少无效交易")
        
        # 5. 连续亏损
        self.trades['是否盈利'] = self.trades['盈亏'] > 0
        consecutive_losses = self._max_consecutive(False)
        
        if consecutive_losses > 5:
            problems.append(f"最大连续亏损: {consecutive_losses}次")
            suggestions.append("建议: 连续亏损后暂停交易，检查策略有效性")
        
        # 输出诊断结果
        print("=" * 60)
        print("问题诊断")
        print("=" * 60)
        
        if problems:
            for i, problem in enumerate(problems):
                print(f"\n问题 {i+1}: {problem}")
                print(f"→ {suggestions[i]}")
        else:
            print("\n未发现明显问题，策略表现正常")
        
        return problems, suggestions
    
    def _max_consecutive(self, value):
        """计算最大连续次数"""
        max_count = 0
        current_count = 0
        
        for v in self.trades['是否盈利']:
            if v == value:
                current_count += 1
                max_count = max(max_count, current_count)
            else:
                current_count = 0
        
        return max_count
```

### 用AI分析

```python
def analyze_with_ai(trades_summary):
    """
    用AI分析交易记录
    
    参数：
    - trades_summary: 交易统计摘要
    """
    prompt = f"""
    请分析以下交易记录：

    统计数据：
    - 总交易次数: {trades_summary['总交易次数']}
    - 胜率: {trades_summary['胜率']:.1f}%
    - 盈亏比: {trades_summary['盈亏比']:.2f}
    - 最大回撤: {trades_summary['最大回撤']:.1f}%
    - 年化收益率: {trades_summary['年化收益率']:.1f}%

    请帮我：
    1. 评估这个策略的整体表现
    2. 指出主要问题
    3. 提供改进建议
    """
    
    # 发送给AI（这里只是示例）
    print(prompt)
```

## 四、持续改进计划

### 改进记录

```python
class ImprovementTracker:
    """改进追踪"""
    
    def __init__(self, file='improvements.csv'):
        self.file = file
        self.records = []
    
    def add_improvement(self, problem, solution, expected_effect):
        """添加改进记录"""
        record = {
            '日期': datetime.now().strftime('%Y-%m-%d'),
            '问题': problem,
            '解决方案': solution,
            '预期效果': expected_effect,
            '验证结果': '待验证'
        }
        self.records.append(record)
        self._save()
    
    def verify_improvement(self, index, result):
        """验证改进效果"""
        self.records[index]['验证结果'] = result
        self._save()
    
    def _save(self):
        df = pd.DataFrame(self.records)
        df.to_csv(self.file, index=False)
    
    def show_history(self):
        """显示改进历史"""
        df = pd.DataFrame(self.records)
        print(df)
```

## 🎯 Try It Now

### 练习 1：分析交易记录

```python
from trade_analysis import TradeAnalyzer

analyzer = TradeAnalyzer('trades.csv')
stats = analyzer.basic_statistics()
analyzer.time_analysis()
analyzer.variety_analysis()
```

### 练习 2：评估策略表现

```python
from trade_analysis import StrategyEvaluator

evaluator = StrategyEvaluator(trades, initial_capital=100000)
evaluator.print_report()
```

### 练习 3：诊断问题

```python
from trade_analysis import ProblemDiagnoser

diagnoser = ProblemDiagnoser(trades)
problems, suggestions = diagnoser.diagnose()
```

## 常见问题

### Q: 多久分析一次交易记录？

**A: 建议每周简单分析，每月深度分析。**

- 每周：检查交易执行情况
- 每月：全面评估策略表现

### Q: 交易记录需要记录什么？

**A: 至少记录：**

- 交易时间、品种、方向
- 价格、手数
- 交易原因（信号）
- 盈亏、手续费

### Q: 分析后如何改进？

**A: 先小范围测试，验证效果。**

- 制定改进计划
- 回测验证
- 小资金实盘测试
- 确认有效后正式使用

## 阶段三小结

恭喜你完成了**进阶篇**的学习！

你已经掌握了：
- 基本面量化方法
- 风险管理系统
- 机器学习应用
- 自动化交易系统
- 策略优化进阶
- 实盘数据分析

下一步，进入**专业篇**，学习更专业的内容。

继续 → [CTA策略精讲](28-cta-strategies.html)