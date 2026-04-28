---
difficulty: "intermediate"
estimated_time: "80分钟"
---

> 🟡 **中级** | ⏱ 80 分钟

**你将学会：** 理解参数优化的概念和方法，学会正确优化避免过拟合，用AI辅助参数选择。

# 参数优化

## 什么是参数优化？

### 定义

**参数优化 = 找到让策略效果最好的参数值**

```
策略参数示例：

均线策略：
- 均线周期（10日、20日、60日？）
- 止损比例（2%、3%、5%？）
- 止盈比例（3%、5%、10%？）

布林带策略：
- 均线周期（20日？）
- 标准差倍数（1.5、2、2.5？）

参数优化的目的：
找到最适合当前品种和行情的参数组合
```

### 优化的困境

```
困境 1：历史最优 ≠ 未来最优
- 参数调到历史表现最好
- 但未来可能失效

困境 2：太多参数
- 参数越多，优化越复杂
- 容易过拟合

困境 3：不同品种不同参数
- 螺纹钢最优参数可能不适合豆粕
- 需要分别优化
```

## 一、优化方法

### 简单网格搜索

```python
"""
参数网格搜索
文件：parameter_grid.py
"""

import pandas as pd
import numpy as np
from itertools import product

def grid_search(strategy_class, symbol, param_grid, start_date, end_date):
    """
    参数网格搜索
    
    参数：
    - strategy_class: 策略类
    - symbol: 品种代码
    - param_grid: 参数网格，如 {'ma_window': [10, 20, 60], 'stop_loss': [0.02, 0.03, 0.05]}
    - start_date: 开始日期
    - end_date: 结束日期
    
    返回：
    - 各参数组合的回测结果
    """
    results = []
    
    # 生成所有参数组合
    param_names = list(param_grid.keys())
    param_values = list(param_grid.values())
    param_combinations = list(product(*param_values))
    
    print(f"总共测试 {len(param_combinations)} 种参数组合")
    
    for params in param_combinations:
        # 创建参数字典
        param_dict = dict(zip(param_names, params))
        
        # 运行策略
        strategy = strategy_class(symbol, **param_dict)
        result = strategy.run(start_date, end_date)
        
        # 回测
        from backtest import Backtest
        backtest = Backtest()
        backtest_result = backtest.run(result)
        
        # 记录结果
        results.append({
            **param_dict,
            '收益率': backtest_result['收益率'],
            '胜率': backtest_result['胜率'],
            '盈亏比': backtest_result['盈亏比'],
            '最大回撤': backtest_result['最大回撤'],
            '交易次数': backtest_result['交易次数']
        })
    
    # 转为DataFrame
    results_df = pd.DataFrame(results)
    
    # 按收益率排序
    results_df = results_df.sort_values('收益率', ascending=False)
    
    return results_df

# 使用示例
if __name__ == "__main__":
    from ma_strategy import MAStrategy
    
    # 参数网格
    param_grid = {
        'ma_window': [10, 20, 30, 60],
        'stop_loss_pct': [0.02, 0.03, 0.05],
        'stop_profit_pct': [0.03, 0.05, 0.10]
    }
    
    # 运行网格搜索
    results = grid_search(
        MAStrategy, 
        "RB0",
        param_grid,
        "2023-01-01",
        "2024-12-31"
    )
    
    print("参数优化结果（按收益率排序）：")
    print(results.head(10))
    
    print("\n最优参数：")
    print(results.iloc[0])
```

### 结果分析

```python
"""
参数结果分析
"""

def analyze_param_results(results_df):
    """分析参数优化结果"""
    
    print("=" * 60)
    print("参数优化分析")
    print("=" * 60)
    
    # 最优参数
    best = results_df.iloc[0]
    print("\n最优参数组合：")
    for col in results_df.columns:
        if col not in ['收益率', '胜率', '盈亏比', '最大回撤', '交易次数']:
            print(f"  {col}: {best[col]}")
    print(f"  收益率: {best['收益率']:.2f}%")
    print(f"  胜率: {best['胜率']:.2f}%")
    print(f"  最大回撤: {best['最大回撤']:.2f}%")
    
    # 参数敏感性分析
    print("\n参数敏感性分析：")
    for param in results_df.columns:
        if param not in ['收益率', '胜率', '盈亏比', '最大回撤', '交易次数']:
            # 计算该参数不同值的表现
            grouped = results_df.groupby(param)['收益率'].mean()
            print(f"\n{param} 不同值平均收益率：")
            for val, avg_return in grouped.items():
                print(f"  {val}: {avg_return:.2f}%")
    
    # 收益率分布
    print("\n收益率分布：")
    print(f"  最高: {results_df['收益率'].max():.2f}%")
    print(f"  平均: {results_df['收益率'].mean():.2f}%")
    print(f"  最低: {results_df['收益率'].min():.2f}%")
    
    # 胜率分布
    print("\n胜率分布：")
    print(f"  最高: {results_df['胜率'].max():.2f}%")
    print(f"  平均: {results_df['胜率'].mean():.2f}%")
    print(f"  最低: {results_df['胜率'].min():.2f}%")
    
    return best
```

## 二、避免过拟合

### 什么是过拟合？

```
过拟合 = 参数过度匹配历史数据，导致未来失效

例子：
历史测试：
- 参数A：收益率50%
- 参数B：收益率20%

实盘后：
- 参数A：收益率5%（大幅下降）
- 参数B：收益率18%（基本持平）

参数A就是过拟合了
```

### 过拟合的特征

| 特征 | 说明 |
|------|------|
| **参数太精确** | 如 ma_window=23（奇怪数字） |
| **收益异常高** | 历史收益率过高（如 > 50%） |
| **交易次数太少** | 少数几次交易决定结果 |
| **参数复杂** | 太多参数，组合太多 |

### 防止过拟合的方法

```
方法 1：参数简单化

选择常用参数：
- 均线：10、20、60（常用周期）
- 止损：2%、3%、5%（常用比例）

不选择奇怪参数：
- 均线：23、47、89（不常见）

方法 2：参数范围检验

检验最优参数附近的表现：
- 如果最优是20日均线
- 检查18日、22日的表现
- 如果附近都好，说明稳定
- 如果只有20好，可能过拟合

方法 3：样本外检验

把数据分成两部分：
- 训练集：优化参数
- 测试集：验证效果

如果测试集效果差，说明过拟合

方法 4：多品种检验

同一个参数测试多个品种：
- 如果多个品种都好，参数稳定
- 如果只有一个品种好，可能过拟合
```

### 样本外检验代码

```python
"""
样本外检验
"""

def out_of_sample_test(strategy_class, symbol, best_params, train_end, test_start, test_end):
    """
    样本外检验
    
    参数：
    - strategy_class: 策略类
    - symbol: 品种
    - best_params: 最优参数
    - train_end: 训练集结束日期
    - test_start: 测试集开始日期
    - test_end: 测试集结束日期
    """
    from backtest import Backtest
    
    # 训练集表现
    strategy_train = strategy_class(symbol, **best_params)
    result_train = strategy_train.run("2023-01-01", train_end)
    backtest_train = Backtest()
    train_result = backtest_train.run(result_train)
    
    # 测试集表现
    strategy_test = strategy_class(symbol, **best_params)
    result_test = strategy_test.run(test_start, test_end)
    backtest_test = Backtest()
    test_result = backtest_test.run(result_test)
    
    print("=" * 50)
    print("样本外检验")
    print("=" * 50)
    print(f"\n训练集 ({train_end} 前)：")
    print(f"  收益率: {train_result['收益率']:.2f}%")
    print(f"  胜率: {train_result['胜率']:.2f}%")
    
    print(f"\n测试集 ({test_start} - {test_end})：")
    print(f"  收益率: {test_result['收益率']:.2f}%")
    print(f"  胜率: {test_result['胜率']:.2f}%")
    
    # 判断是否过拟合
    if train_result['收益率'] > 20 and test_result['收益率'] < 5:
        print("\n⚠️ 可能过拟合：训练集表现好，测试集表现差")
    elif abs(train_result['收益率'] - test_result['收益率']) < 10:
        print("\n✅ 参数稳定：训练集和测试集表现相近")
    else:
        print("\n⚠️ 需注意：训练集和测试集差异较大")
    
    return train_result, test_result
```

## 三、用AI辅助参数选择

### 让AI分析优化结果

```
请帮我分析参数优化结果：

优化结果：
（粘贴优化结果表格）

请告诉我：
1. 最优参数是什么？为什么？
2. 参数是否稳定（附近参数表现如何）？
3. 是否有过拟合风险？
4. 你推荐用什么参数？
```

### 让AI推荐参数

```
我要做螺纹钢均线策略，请帮我推荐参数：

品种：螺纹钢
策略：均线突破
时间：打算测试2023-2024年数据

请推荐：
1. 合适的均线周期范围
2. 合适的止损比例范围
3. 合适的止盈比例范围
4. 解释推荐理由
```

### AI分析示例回答

```
AI回答示例：

根据历史经验，我推荐以下参数范围：

均线周期：20日或60日
- 20日：反映一个月趋势，适合波段
- 60日：反映两个月趋势，更稳定

止损比例：3%-5%
- 2%太紧，容易被噪音触发
- 5%适中，能承受正常波动
- 10%太宽，风险较大

止盈比例：5%-10%
- 3%太小，可能频繁止盈
- 5%适中
- 10%可以捕捉较大趋势

推荐组合：
- 进取型：20日均线，3%止损，10%止盈
- 稳健型：60日均线，5%止损，5%止盈

建议先用稳健参数测试，效果好再尝试进取参数。
```

## 四、参数优化实践

### 实际优化流程

```
流程图：

┌─────────────────┐
│  1. 选择品种    │ 选择要优化的品种
└────────┬────────┘
         │
┌────────▼────────┐
│  2. 选择参数范围│ 确定要测试的参数范围
└────────┬────────┘
         │
┌────────▼────────┐
│  3. 网格搜索    │ 测试所有参数组合
└────────┬────────┘
         │
┌────────▼────────┐
│  4. 结果分析    │ 分析各参数表现
└────────┬────────┘
         │
┌────────▼────────┐
│  5. 稳定性检验  │ 检验参数是否稳定
└────────┬────────┘
         │
┌────────▼────────┐
│  6. 样本外检验  │ 测试集验证效果
└────────┬────────┘
         │
┌────────▼────────┐
│  7. 最终选择    │ 选择最终参数
└─────────────────┘
```

### 完整优化脚本

```python
"""
完整参数优化脚本
文件：run_optimization.py
"""

from ma_strategy import MAStrategy
from parameter_grid import grid_search, analyze_param_results
from out_of_sample_test import out_of_sample_test

def run_full_optimization():
    """运行完整参数优化流程"""
    
    print("步骤 1：参数网格搜索")
    param_grid = {
        'ma_window': [10, 20, 30, 60],
        'stop_loss_pct': [0.02, 0.03, 0.05],
        'stop_profit_pct': [0.03, 0.05, 0.10]
    }
    
    results = grid_search(
        MAStrategy,
        "RB0",
        param_grid,
        "2023-01-01",
        "2024-12-31"
    )
    
    print("\n步骤 2：结果分析")
    best = analyze_param_results(results)
    
    print("\n步骤 3：样本外检验")
    best_params = {
        'ma_window': int(best['ma_window']),
        'stop_loss_pct': float(best['stop_loss_pct']),
        'stop_profit_pct': float(best['stop_profit_pct'])
    }
    
    out_of_sample_test(
        MAStrategy,
        "RB0",
        best_params,
        "2024-06-30",
        "2024-07-01",
        "2024-12-31"
    )
    
    print("\n步骤 4：多品种检验")
    symbols = ["RB0", "M0", "I0"]
    for symbol in symbols:
        strategy = MAStrategy(symbol, **best_params)
        result = strategy.run("2024-01-01", "2024-12-31")
        from backtest import Backtest
        backtest = Backtest()
        backtest_result = backtest.run(result)
        print(f"\n{symbol} 结果：")
        print(f"  收益率: {backtest_result['收益率']:.2f}%")
    
    return best_params

if __name__ == "__main__":
    best_params = run_full_optimization()
    print("\n最终推荐参数：")
    print(best_params)
```

## 🎯 Try It Now

### 练习 1：运行参数优化

运行网格搜索：

```python
from parameter_grid import grid_search
from ma_strategy import MAStrategy

param_grid = {
    'ma_window': [10, 20, 60],
    'stop_loss_pct': [0.03, 0.05]
}

results = grid_search(MAStrategy, "RB0", param_grid, "2023-01-01", "2024-12-31")
print(results)
```

### 练习 2：分析优化结果

把结果发给AI：

```
我的参数优化结果是：
（粘贴表格）

请帮我分析：
1. 哪个参数组合最好？
2. 参数是否稳定？
3. 有过拟合风险吗？
```

### 练习 3：样本外检验

用最优参数测试新数据：

```python
# 用最优参数测试2024年下半年
best_params = results.iloc[0]  # 最优参数
strategy = MAStrategy("RB0", **best_params.to_dict())
result = strategy.run("2024-07-01", "2024-12-31")
# 对比结果
```

## 常见问题

### Q: 参数优化要花多少时间？

**A: 取决于参数组合数量。**

- 简单优化（几个参数）：几分钟
- 复杂优化（很多参数）：可能几小时

建议：先简单优化，效果好再深入。

### Q: 最优参数多久更新一次？

**A: 建议3-6个月检查一次。**

市场可能变化，参数可能失效：
- 定期检查参数表现
- 发现效果下降及时调整

### Q: 不同品种用不同参数吗？

**A: 是的，建议分别优化。**

不同品种特点不同：
- 螺纹钢波动中等
- 豆粕波动较小
- 铁矿石波动较大

适合的参数可能不同。

## 下一章预告

你已经掌握参数优化了。下一步，学习如何实盘执行策略。

下一章，我们学习 **实盘执行**：
- 如何手动执行策略信号
- 如何监控策略表现
- 如何记录和复盘交易

继续 → [实盘执行](18-real-trading.html)