---
difficulty: "expert"
estimated_time: "90分钟"
---

> 🔵 **专家** | ⏱ 90 分钟

**你将学会：** 了解高频交易概念，理解延迟优化方法，认识订单簿策略。

# 高频交易基础

## 什么是高频交易？

```
高频交易 (HFT) = High Frequency Trading

特点：
1. 持仓时间极短（秒级到毫秒级）
2. 交易频率极高（每天数千到数万次）
3. 依赖技术优势（低延迟、高速度）
4. 收益来源微小价差

与普通量化交易的区别：

普通量化：
- 持仓：小时到天
- 频率：每天几次到几十次
- 收益：捕捉较大价格波动

高频交易：
- 持仓：毫秒到秒
- 频率：每天数千次
- 收益：捕捉微小价差
```

## 一、高频交易类型

### 做市策略

```
做市 = 同时挂买单和卖单，赚取买卖价差

示例：
当前市场：买一 3800，卖一 3801

做市商操作：
- 挂买单 @ 3799.5
- 挂卖单 @ 3801.5

如果都成交：
- 买价 3799.5
- 卖价 3801.5
- 赚取价差 2元

风险：
- 价格单边运动
- 持仓累积
```

### 套利策略

```
高频套利：

1. 跨交易所套利
   - 同一品种不同交易所价差
   - 需要极速执行

2. 跨期套利
   - 近月远月价差
   - 价差瞬间偏离时套利

3. ETF套利
   - ETF与成分股之间套利
```

### 订单流策略

```
订单流分析：

原理：
- 大单来了，价格可能往那个方向走
- 通过分析订单流预测短期价格

方法：
- 监控大单
- 分析买卖力量
- 预测短期价格方向
```

## 二、延迟优化

### 延迟来源

```
交易延迟链路：

1. 行情延迟
   - 交易所 → 券商 → 你
   - 几十毫秒到几百毫秒

2. 处理延迟
   - 解析行情
   - 计算信号
   - 构造订单

3. 网络延迟
   - 你的服务器 → 券商服务器
   - 取决于距离和网络

4. 撮合延迟
   - 券商收到订单 → 交易所撮合
   - 取决于券商速度
```

### 优化方法

| 环节 | 优化方法 | 效果 |
|------|----------|------|
| **行情** | 托管机房、专线 | 降低到毫秒级 |
| **处理** | C++代替Python、优化算法 | 提高计算速度 |
| **网络** | 光纤专线、服务器靠近交易所 | 降低网络延迟 |
| **下单** | 高速接口、智能路由 | 快速执行 |

### 延迟测试

```python
"""
延迟测试
文件：latency_test.py
"""

import time
import statistics

class LatencyTester:
    """延迟测试器"""
    
    def __init__(self):
        self.latencies = []
    
    def measure(self, func, *args):
        """
        测量函数执行延迟
        
        参数：
        - func: 要测试的函数
        - args: 函数参数
        """
        start = time.perf_counter()
        result = func(*args)
        end = time.perf_counter()
        
        latency_ms = (end - start) * 1000
        self.latencies.append(latency_ms)
        
        return result, latency_ms
    
    def stats(self):
        """统计延迟"""
        if not self.latencies:
            return None
        
        return {
            '平均延迟': statistics.mean(self.latencies),
            '最小延迟': min(self.latencies),
            '最大延迟': max(self.latencies),
            '中位数': statistics.median(self.latencies),
            '标准差': statistics.stdev(self.latencies) if len(self.latencies) > 1 else 0
        }


# 测试示例
if __name__ == "__main__":
    def sample_operation():
        # 模拟操作
        time.sleep(0.001)
        return "done"
    
    tester = LatencyTester()
    
    for i in range(100):
        result, latency = tester.measure(sample_operation)
    
    stats = tester.stats()
    print("延迟统计:")
    for key, value in stats.items():
        print(f"  {key}: {value:.3f}ms")
```

## 三、订单簿分析

### 订单簿结构

```
订单簿 = 买卖挂单列表

示例：

卖五: 3805  100手
卖四: 3804  150手
卖三: 3803  200手
卖二: 3802  180手
卖一: 3801  120手  ← 最优卖价
-------------------
买一: 3800  100手  ← 最优买价
买二: 3799  150手
买三: 3798  180手
买四: 3797  200手
买五: 3796  120手

价差 = 卖一 - 买一 = 3801 - 3800 = 1元
```

### 订单簿数据处理

```python
"""
订单簿分析
文件：order_book.py
"""

import pandas as pd

class OrderBook:
    """订单簿"""
    
    def __init__(self, depth=5):
        self.depth = depth
        self.bids = []  # 买单 [(价格, 量), ...]
        self.asks = []  # 卖单
    
    def update(self, bids, asks):
        """
        更新订单簿
        
        参数：
        - bids: 买单列表 [(价格, 量), ...]
        - asks: 卖单列表
        """
        self.bids = sorted(bids, key=lambda x: -x[0])[:self.depth]  # 价格降序
        self.asks = sorted(asks, key=lambda x: x[0])[:self.depth]   # 价格升序
    
    def get_mid_price(self):
        """获取中间价"""
        if self.bids and self.asks:
            return (self.bids[0][0] + self.asks[0][0]) / 2
        return None
    
    def get_spread(self):
        """获取价差"""
        if self.bids and self.asks:
            return self.asks[0][0] - self.bids[0][0]
        return None
    
    def get_imbalance(self):
        """
        获取买卖不平衡度
        
        正值：买盘强
        负值：卖盘强
        """
        if not self.bids or not self.asks:
            return 0
        
        bid_volume = sum(v for _, v in self.bids)
        ask_volume = sum(v for _, v in self.asks)
        
        total = bid_volume + ask_volume
        if total == 0:
            return 0
        
        return (bid_volume - ask_volume) / total
    
    def get_weighted_price(self):
        """获取加权价格"""
        if not self.bids or not self.asks:
            return None
        
        # 买单加权价
        bid_total_value = sum(p * v for p, v in self.bids)
        bid_total_volume = sum(v for _, v in self.bids)
        bid_weighted = bid_total_value / bid_total_volume if bid_total_volume > 0 else 0
        
        # 卖单加权价
        ask_total_value = sum(p * v for p, v in self.asks)
        ask_total_volume = sum(v for _, v in self.asks)
        ask_weighted = ask_total_value / ask_total_volume if ask_total_volume > 0 else 0
        
        return (bid_weighted + ask_weighted) / 2
```

### 订单流信号

```python
class OrderFlowSignal:
    """订单流信号"""
    
    def __init__(self, window=100):
        self.window = window
        self.flow_history = []
    
    def update(self, order_book):
        """
        更新订单流
        
        参数：
        - order_book: 当前订单簿
        """
        imbalance = order_book.get_imbalance()
        self.flow_history.append(imbalance)
        
        # 保持窗口大小
        if len(self.flow_history) > self.window:
            self.flow_history.pop(0)
    
    def get_signal(self):
        """
        获取交易信号
        
        返回：
        - 1: 买入信号
        - -1: 卖出信号
        - 0: 无信号
        """
        if len(self.flow_history) < self.window:
            return 0
        
        # 计算平均不平衡度
        avg_imbalance = sum(self.flow_history) / len(self.flow_history)
        
        # 阈值判断
        threshold = 0.3
        
        if avg_imbalance > threshold:
            return 1  # 买盘持续强
        elif avg_imbalance < -threshold:
            return -1  # 卖盘持续强
        else:
            return 0
```

## 四、高频交易门槛

### 技术门槛

```
技术要求：

1. 低延迟系统
   - C++编程能力
   - 网络编程
   - 系统优化

2. 硬件要求
   - 高性能服务器
   - 低延迟网卡
   - 内存数据库

3. 网络要求
   - 专线连接
   - 托管机房
   - 极低延迟
```

### 资金门槛

```
资金要求：

1. 硬件投入
   - 高性能服务器：几十万
   - 网络设备：几万到几十万

2. 网络费用
   - 专线：每年几万到几十万
   - 托管：每年几万

3. 交易资金
   - 一般需要百万级别

总计：百万级起步
```

### 合规要求

```
合规要求：

1. 报备
   - 向交易所报备
   - 说明策略类型

2. 监控
   - 异常交易监控
   - 大额交易报备

3. 限制
   - 禁止幌骗（频繁撤单）
   - 禁止扰动市场
```

## 五、小资金的替代方案

### 降低频率

```
对于小资金，可以做"低频高频"：

- 频率：分钟级而不是毫秒级
- 技术：Python可以满足
- 资金：几万到几十万

策略方向：
- 日内波段
- 高频信号 + 手动执行
- 半自动化交易
```

### 使用现成平台

```
一些量化平台提供高频功能：

- 聚宽、米筐等
- 提供API接口
- 服务器托管
- 降低技术门槛

但需要注意：
- 平台费用
- 延迟限制
- 功能限制
```

## 🎯 Try It Now

### 练习 1：理解高频交易

```
请向AI询问：

1. 高频交易和普通量化交易的区别？
2. 高频交易需要什么条件？
3. 小资金能做高频交易吗？
```

### 练习 2：订单簿分析

```python
from order_book import OrderBook

# 创建订单簿
ob = OrderBook(depth=5)

# 更新数据
bids = [(3800, 100), (3799, 150), (3798, 200)]
asks = [(3801, 120), (3802, 180), (3803, 200)]
ob.update(bids, asks)

# 分析
print(f"中间价: {ob.get_mid_price()}")
print(f"价差: {ob.get_spread()}")
print(f"买卖不平衡: {ob.get_imbalance():.2f}")
```

### 练习 3：延迟测试

```python
from latency_test import LatencyTester

def your_function():
    # 测试你的代码延迟
    pass

tester = LatencyTester()
for i in range(100):
    tester.measure(your_function)

print(tester.stats())
```

## 常见问题

### Q: 高频交易合法吗？

**A: 合法，但有严格监管。**

- 需要报备
- 禁止幌骗
- 遵守规则

### Q: 散户能做高频吗？

**A: 技术和资金门槛很高。**

- 需要百万级资金
- 需要专业技术
- 建议从低频开始

### Q: Python能做高频吗？

**A: 可以做中低频，真正高频需要C++。**

- Python延迟较高
- 高频需要微秒级
- 中低频Python够用

## 下一章预告

你已经了解高频交易基础了。下一章学习量化研究方法。

下一章，我们学习 **量化研究方法**：
- 因子研究
- 回归分析
- 统计检验

继续 → [量化研究方法](32-quant-research.html)