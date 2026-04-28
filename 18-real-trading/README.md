---
difficulty: "intermediate"
estimated_time: "90分钟"
---

> 🟡 **中级** | ⏱ 90 分钟

**你将学会：** 如何手动执行策略信号，如何监控策略表现，如何记录和复盘交易。

# 实盘执行

## 从回测到实盘

```
回测 vs 实盘的区别：

回测：
- 用历史数据
- 结果确定
- 没有心理压力
- 不花真钱

实盘：
- 用实时数据
- 结果不确定
- 有心理压力
- 花真钱

关键：小资金尝试，逐步积累经验
```

## 一、实盘准备工作

### 开户准备

```
开户流程：

1. 选择期货公司
   - 大型期货公司（永安、中信、华泰等）
   - 服务好，软件稳定

2. 准备材料
   - 身份证
   - 银行卡
   - 手机号

3. 网上开户
   - 期货公司官网或APP
   - 填写信息、视频验证
   - 通常1-2天完成

4. 银期转账
   - 绑定银行卡
   - 可以转入转出资金

5. 下载交易软件
   - 期货公司提供的软件
   - 或文华财经、博易大师等
```

### 资金准备

| 资金量 | 建议操作 |
|--------|----------|
| 5000元以下 | 做玉米、豆粕等小品种，1手 |
| 5000-2万 | 螺纹钢、豆粕，1-2手 |
| 2-5万 | 可以尝试多个品种 |
| 5万以上 | 可以做更多品种和策略 |

**新手建议：用最小资金（5000元）开始尝试。**

### 心理准备

```
心理准备：

1. 接受亏损
   - 亏损是交易的一部分
   - 不要期望每次都赚钱

2. 控制情绪
   - 不要因为亏损而恐慌
   - 不要因为盈利而贪婪

3. 遵守规则
   - 按策略信号执行
   - 不要随意修改

4. 小资金心态
   - 把初始资金当成学费
   - 重点是学习，不是赚钱
```

## 二、手动执行策略信号

### 执行流程

```
每日执行流程：

早上开盘前：
1. 查看昨日收盘价
2. 运行策略代码生成信号
3. 确定今天的操作计划

开盘后：
1. 如果有买入信号，等待合适时机买入
2. 如果有卖出信号，等待合适时机卖出
3. 如果持仓，监控止损止盈条件

收盘后：
1. 记录今天的交易
2. 分析执行情况
3. 准备明天的计划
```

### 信号生成代码

```python
"""
每日信号生成
文件：daily_signal.py
"""

import akshare as ak
import pandas as pd
from datetime import datetime, timedelta

class DailySignalGenerator:
    """每日信号生成器"""
    
    def __init__(self, strategy, symbol):
        self.strategy = strategy
        self.symbol = symbol
    
    def get_latest_signal(self):
        """获取最新信号"""
        # 获取最近数据
        end_date = datetime.now().strftime('%Y-%m-%d')
        start_date = (datetime.now() - timedelta(days=365)).strftime('%Y-%m-%d')
        
        # 运行策略
        result = self.strategy.run(start_date, end_date)
        
        # 返回最近信号
        latest = result.iloc[-1]
        return {
            '日期': latest['日期'],
            '收盘价': latest['收盘价'],
            '信号': latest['信号'],
            '持仓状态': latest['持仓状态']
        }
    
    def print_signal(self):
        """打印信号"""
        signal = self.get_latest_signal()
        
        print("=" * 50)
        print("今日交易信号")
        print("=" * 50)
        print(f"日期: {signal['日期']}")
        print(f"收盘价: {signal['收盘价']}")
        print(f"信号: {signal['信号']}")
        print(f"持仓状态: {signal['持仓状态']}")
        
        # 操作建议
        if signal['信号'] == '买入':
            print("\n操作建议：")
            print("  ✅ 明天开盘可以考虑买入")
            print(f"  💰 参考价格：{signal['收盘价']}")
            print("  ⚠️ 注意：开盘价可能不同，根据实际情况调整")
        
        elif signal['信号'] == '卖出':
            print("\n操作建议：")
            print("  ✅ 明天开盘可以考虑卖出")
            print("  ⚠️ 如果持仓，考虑平仓")
        
        elif signal['信号'] == '止损卖出':
            print("\n操作建议：")
            print("  ⚠️ 触发止损条件")
            print("  ✅ 建议立即平仓止损")
        
        elif signal['信号'] == '止盈卖出':
            print("\n操作建议：")
            print("  ✅ 触发止盈条件")
            print("  ✅ 建议平仓止盈")
        
        elif signal['持仓状态'] == 1:
            print("\n当前持仓：")
            print("  📊 继续持仓")
            print("  💰 注意监控止损止盈条件")
        
        else:
            print("\n当前状态：")
            print("  📊 空仓，无操作")
        
        print("=" * 50)

# 使用示例
if __name__ == "__main__":
    from ma_strategy import MAStrategy
    
    strategy = MAStrategy("RB0", ma_window=20)
    generator = DailySignalGenerator(strategy, "RB0")
    generator.print_signal()
```

### 执行注意事项

```
执行注意事项：

1. 信号时间
   - 信号是基于昨日收盘价
   - 今日开盘价可能不同
   - 需要根据实际情况调整

2. 滑点处理
   - 实盘成交价可能偏离信号价
   - 买入时价格可能更高
   - 卖出时价格可能更低

3. 成交时间
   - 开盘时波动大，可能不适合立即下单
   - 可以等几分钟稳定后再下单

4. 流动性
   - 选择主力合约
   - 流动性好的品种更容易成交

5. 手动 vs 自动
   - 手动执行：人决策下单
   - 自动执行：程序自动下单（需要程序接口）
   - 新手建议手动执行
```

## 三、交易记录

### 记录模板

```python
"""
交易记录模块
文件：trade_log.py
"""

import pandas as pd
from datetime import datetime

class TradeLog:
    """交易记录"""
    
    def __init__(self, log_file='trade_log.csv'):
        self.log_file = log_file
        self.records = []
        
        # 尝试加载已有记录
        try:
            self.records = pd.read_csv(log_file).to_dict('records')
        except:
            self.records = []
    
    def add_trade(self, trade_info):
        """
        添加交易记录
        
        参数：
        - trade_info: dict 包含交易信息
        """
        record = {
            '记录时间': datetime.now().strftime('%Y-%m-%d %H:%M'),
            **trade_info
        }
        self.records.append(record)
        self._save()
    
    def _save(self):
        """保存记录"""
        df = pd.DataFrame(self.records)
        df.to_csv(self.log_file, index=False)
    
    def show_records(self, n=10):
        """显示最近记录"""
        df = pd.DataFrame(self.records)
        print(df.tail(n))
    
    def analyze(self):
        """分析交易记录"""
        if len(self.records) == 0:
            print("暂无交易记录")
            return
        
        df = pd.DataFrame(self.records)
        
        # 统计
        total_trades = len(df)
        
        if '盈亏' in df.columns:
            total_profit = df['盈亏'].sum()
            win_trades = df[df['盈亏'] > 0]
            loss_trades = df[df['盈亏'] <= 0]
            
            print("=" * 50)
            print("交易记录分析")
            print("=" * 50)
            print(f"总交易次数: {total_trades}")
            print(f"总盈亏: {total_profit:.2f}")
            print(f"盈利次数: {len(win_trades)}")
            print(f"亏损次数: {len(loss_trades)}")
            if total_trades > 0:
                print(f"胜率: {len(win_trades)/total_trades*100:.2f}%")

# 使用示例
if __name__ == "__main__":
    log = TradeLog()
    
    # 记录交易
    log.add_trade({
        '品种': '螺纹钢',
        '方向': '买入',
        '价格': 3800,
        '手数': 1,
        '原因': '均线突破信号',
        '日期': '2024-01-15'
    })
    
    # 记录卖出
    log.add_trade({
        '品种': '螺纹钢',
        '方向': '卖出',
        '价格': 3850,
        '手数': 1,
        '原因': '止盈',
        '盈亏': 500,
        '日期': '2024-01-20'
    })
    
    # 显示记录
    log.show_records()
    
    # 分析
    log.analyze()
```

### Excel记录模板

| 字段 | 说明 |
|------|------|
| 日期 | 交易日期 |
| 品种 | 交易品种 |
| 方向 | 买入/卖出 |
| 价格 | 成交价格 |
| 手数 | 交易手数 |
| 原因 | 交易原因（信号/止损/止盈） |
| 盈亏 | 本次盈亏 |
| 备注 | 其他说明 |

## 四、监控与复盘

### 每日监控

```python
"""
每日监控脚本
文件：daily_monitor.py
"""

def daily_monitor_check(position_info, current_price, strategy_params):
    """
    每日监控检查
    
    参数：
    - position_info: 持仓信息（入场价、手数等）
    - current_price: 当前价格
    - strategy_params: 策略参数（止损比例等）
    """
    if position_info['持仓状态'] == 0:
        print("当前空仓，无需监控")
        return
    
    entry_price = position_info['入场价格']
    stop_loss_pct = strategy_params['stop_loss_pct']
    stop_profit_pct = strategy_params['stop_profit_pct']
    
    # 计算当前盈亏
    profit_pct = (current_price - entry_price) / entry_price * 100
    
    print("=" * 50)
    print("持仓监控")
    print("=" * 50)
    print(f"入场价格: {entry_price}")
    print(f"当前价格: {current_price}")
    print(f"当前盈亏: {profit_pct:.2f}%")
    
    # 止损检查
    if profit_pct < -stop_loss_pct * 100:
        print(f"\n⚠️ 止损警报！")
        print(f"  当前亏损 {profit_pct:.2f}%")
        print(f"  止损线 {stop_loss_pct*100:.2f}%")
        print(f"  建议：考虑止损卖出")
    
    # 止盈检查
    elif profit_pct > stop_profit_pct * 100:
        print(f"\n✅ 止盈触发！")
        print(f"  当前盈利 {profit_pct:.2f}%")
        print(f"  止盈线 {stop_profit_pct*100:.2f}%")
        print(f"  建议：考虑止盈卖出")
    
    else:
        print(f"\n📊 正常持仓")
        print(f"  止损线: {stop_loss_pct*100:.2f}%")
        print(f"  止盈线: {stop_profit_pct*100:.2f}%")
    
    print("=" * 50)
```

### 每周复盘

```
每周复盘内容：

1. 交易统计
   - 本周交易次数
   - 盈亏统计
   - 胜率计算

2. 策略效果
   - 信号执行情况
   - 策略是否按预期工作
   - 有什么偏差

3. 执行质量
   - 是否按信号执行
   - 是否有遗漏或延迟
   - 滑点情况

4. 市场分析
   - 本周市场特点
   - 策略适应性如何

5. 改进计划
   - 发现什么问题
   - 如何改进
```

### 复盘代码

```python
"""
每周复盘脚本
文件：weekly_review.py
"""

import pandas as pd
from datetime import datetime, timedelta

def weekly_review(log_file='trade_log.csv'):
    """每周复盘"""
    
    # 加载交易记录
    df = pd.read_csv(log_file)
    
    # 筛选本周记录
    today = datetime.now()
    week_start = today - timedelta(days=today.weekday())
    
    df['日期'] = pd.to_datetime(df['日期'])
    week_df = df[df['日期'] >= week_start]
    
    print("=" * 50)
    print("本周复盘")
    print("=" * 50)
    print(f"时间范围: {week_start.strftime('%Y-%m-%d')} 至 {today.strftime('%Y-%m-%d')}")
    
    # 统计
    print(f"\n交易次数: {len(week_df)}")
    
    if '盈亏' in week_df.columns:
        print(f"总盈亏: {week_df['盈亏'].sum():.2f}")
        
        win_trades = week_df[week_df['盈亏'] > 0]
        loss_trades = week_df[week_df['盈亏'] <= 0]
        
        print(f"盈利次数: {len(win_trades)}")
        print(f"亏损次数: {len(loss_trades)}")
        
        if len(week_df) > 0:
            print(f"胜率: {len(win_trades)/len(week_df)*100:.2f}%")
    
    # 交易详情
    print("\n本周交易详情：")
    print(week_df[['日期', '品种', '方向', '价格', '原因']])
    
    print("=" * 50)
    
    # AI分析提示
    print("\n建议：把以上数据发给AI，请AI分析本周表现并提出改进建议")
```

## 五、用AI辅助实盘

### 每日信号询问

```
每天早上问AI：

请帮我分析今天螺纹钢的交易信号：

昨日收盘价：3800
20日均线：3790
当前持仓：空仓

请告诉我：
1. 根据均线突破策略，今天应该怎么做？
2. 如果买入，参考价格是多少？
3. 有什么需要注意的？
```

### 持仓监控询问

```
持仓期间问AI：

我持有螺纹钢1手：
入场价格：3800
止损线：-3%
止盈线：+5%

当前价格：3850

请帮我分析：
1. 当前盈亏是多少？
2. 是否触发止损止盈？
3. 下一步应该怎么做？
```

### 复盘分析询问

```
每周问AI：

本周我的交易记录：
（粘贴交易记录）

请帮我分析：
1. 本周整体表现如何？
2. 有哪些做得好的地方？
3. 有哪些需要改进？
4. 下周有什么建议？
```

## 🎯 Try It Now

### 练习 1：设置交易记录

1. 创建交易记录文件（Excel或代码）
2. 记录模拟交易（不真买，只是记录）

### 练习 2：模拟执行信号

```python
from daily_signal import DailySignalGenerator
from ma_strategy import MAStrategy

strategy = MAStrategy("RB0")
generator = DailySignalGenerator(strategy, "RB0")
generator.print_signal()
```

### 练习 3：模拟持仓监控

```python
from daily_monitor import daily_monitor_check

# 模拟持仓
position = {
    '持仓状态': 1,
    '入场价格': 3800
}

params = {
    'stop_loss_pct': 0.03,
    'stop_profit_pct': 0.05
}

# 检查当前价格
daily_monitor_check(position, 3850, params)  # 盈利
daily_monitor_check(position, 3690, params)  # 亏损
```

## 常见问题

### Q: 手动执行会不会错过时机？

**A: 对于日线策略，影响不大。**

日线策略：
- 信号基于昨日收盘价
- 今日开盘执行即可
- 不需要精确时机

日内策略：
- 需要更及时执行
- 手动可能错过

新手建议：先做日线策略。

### Q: 什么时候应该停止实盘？

**A: 发现以下情况停止：**

1. 连续亏损超过预期（如连续5次止损）
2. 策略效果明显变差
3. 心理压力太大
4. 发现策略逻辑有问题

停止后：回到回测，分析原因，改进后再尝试。

### Q: 实盘多久算入门？

**A: 建议3个月以上。**

3个月时间：
- 经历不同行情
- 有足够交易记录
- 能评估策略效果

如果3个月表现稳定，可以逐步增加资金。

## 下一章预告

你已经学会实盘执行了。下一步，学习如何把交易结果反馈到策略改进。

下一章，我们学习 **结果反馈与改进**：
- 如何分析实盘结果
- 如何改进策略
- 如何持续优化

继续 → [结果反馈与改进](19-feedback-loop.html)