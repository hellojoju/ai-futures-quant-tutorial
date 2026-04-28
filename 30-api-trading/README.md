---
difficulty: "expert"
estimated_time: "120分钟"
---

> 🔵 **专家** | ⏱ 120 分钟

**你将学会：** 了解期货程序化交易接口，学会API调用方法，实现自动下单功能。

# 程序化交易接口

## 什么是程序化交易？

```
程序化交易 = 计算机自动执行交易

手动交易：
- 人看盘
- 人决策
- 人下单

程序化交易：
- 程序监控行情
- 程序生成信号
- 程序自动下单

优势：
- 速度快
- 无情绪
- 24小时运行
```

## 一、国内期货API概述

### 主要接口类型

| 类型 | 说明 | 适用人群 |
|------|------|----------|
| **CTP** | 期货公司标准接口 | 专业交易者 |
| **期货公司API** | 各期货公司自有接口 | 需要特定功能者 |
| **第三方平台** | 如易盛、飞马 | 追求便捷性者 |

### CTP接口

```
CTP = Comprehensice Transaction Platform

特点：
- 上海期货交易所开发
- 国内期货公司标准接口
- 免费、稳定、功能全

功能：
- 行情订阅
- 下单撤单
- 持仓查询
- 资金查询

门槛：
- 通常需要50万以上资金
- 部分期货公司门槛较低
```

## 二、CTP接口基础

### 架构介绍

```
CTP架构：

┌─────────────────┐
│   你的程序      │
└────────┬────────┘
         │ API调用
┌────────▼────────┐
│   CTP API       │
└────────┬────────┘
         │ 网络连接
┌────────▼────────┐
│   期货公司柜台  │
└────────┬────────┘
         │
┌────────▼────────┐
│   交易所        │
└─────────────────┘
```

### Python CTP封装

```python
"""
CTP接口使用示例
文件：ctp_trading.py

注：实际使用需要安装CTP API和对应Python封装
如：pip install pyctp (或其他封装库)
"""

# 以下是概念性代码，实际API调用可能略有不同

class CTPTrader:
    """CTP交易接口"""
    
    def __init__(self, front_address, broker_id, investor_id, password):
        """
        参数：
        - front_address: 期货公司前置地址
        - broker_id: 经纪商代码
        - investor_id: 投资者账号
        - password: 密码
        """
        self.front_address = front_address
        self.broker_id = broker_id
        self.investor_id = investor_id
        self.password = password
        
        self.is_connected = False
        self.is_login = False
    
    def connect(self):
        """连接服务器"""
        # 实际代码：调用CTP API连接
        print(f"连接服务器: {self.front_address}")
        # api.RegisterFront(self.front_address)
        # api.Init()
    
    def login(self):
        """登录"""
        # 实际代码：发送登录请求
        print(f"登录账号: {self.investor_id}")
        # api.ReqUserLogin(...)
    
    def query_account(self):
        """查询账户"""
        # 实际代码：请求账户信息
        print("查询账户资金...")
        # api.ReqQryTradingAccount(...)
    
    def query_position(self):
        """查询持仓"""
        # 实际代码：请求持仓信息
        print("查询持仓...")
        # api.ReqQryInvestorPosition(...)
    
    def insert_order(self, instrument_id, direction, offset, price, volume):
        """
        下单
        
        参数：
        - instrument_id: 合约代码
        - direction: 方向（买/卖）
        - offset: 开平（开仓/平仓）
        - price: 价格
        - volume: 数量
        """
        print(f"下单: {instrument_id} {direction} {offset} {volume}手 @ {price}")
        # 实际代码：构造订单请求并发送
        # api.ReqOrderInsert(...)
    
    def cancel_order(self, order_ref):
        """撤单"""
        print(f"撤单: {order_ref}")
        # api.ReqOrderAction(...)
```

### 行情接口

```python
class CTPMarketData:
    """CTP行情接口"""
    
    def __init__(self, front_address):
        self.front_address = front_address
        self.subscribed = []
    
    def connect(self):
        """连接行情服务器"""
        print(f"连接行情服务器: {self.front_address}")
    
    def subscribe(self, instruments):
        """
        订阅行情
        
        参数：
        - instruments: 合约代码列表
        """
        self.subscribed.extend(instruments)
        print(f"订阅行情: {instruments}")
        # api.SubscribeMarketData(instruments)
    
    def on_tick(self, tick_data):
        """
        行情回调
        
        参数：
        - tick_data: 行情数据
        """
        # 行情到达时自动调用
        instrument = tick_data['InstrumentID']
        last_price = tick_data['LastPrice']
        print(f"{instrument}: {last_price}")


# 使用示例
if __name__ == "__main__":
    # 配置（从期货公司获取）
    CONFIG = {
        'front_address': 'tcp://180.168.146.187:10201',  # 示例地址
        'broker_id': '9999',
        'investor_id': 'your_account',
        'password': 'your_password'
    }
    
    # 创建交易接口
    trader = CTPTrader(
        CONFIG['front_address'],
        CONFIG['broker_id'],
        CONFIG['investor_id'],
        CONFIG['password']
    )
    
    # 连接登录
    trader.connect()
    trader.login()
    
    # 查询
    trader.query_account()
    trader.query_position()
    
    # 下单
    trader.insert_order('rb2505', 'buy', 'open', 3800, 1)
```

## 三、自动交易系统

### 完整系统架构

```python
"""
自动交易系统
文件：auto_trading_system.py
"""

class AutoTradingSystem:
    """自动交易系统"""
    
    def __init__(self, config, strategy):
        """
        参数：
        - config: 配置
        - strategy: 策略实例
        """
        self.config = config
        self.strategy = strategy
        
        # 初始化接口
        self.market_api = None
        self.trader_api = None
        
        # 状态
        self.positions = {}
        self.orders = {}
        self.running = False
    
    def initialize(self):
        """初始化"""
        # 连接行情
        self.market_api = CTPMarketData(self.config['market_front'])
        self.market_api.connect()
        
        # 连接交易
        self.trader_api = CTPTrader(
            self.config['trader_front'],
            self.config['broker_id'],
            self.config['investor_id'],
            self.config['password']
        )
        self.trader_api.connect()
        self.trader_api.login()
        
        # 查询初始状态
        self.trader_api.query_account()
        self.trader_api.query_position()
        
        print("系统初始化完成")
    
    def on_tick(self, tick_data):
        """
        行情处理
        
        参数：
        - tick_data: 行情数据
        """
        instrument = tick_data['InstrumentID']
        last_price = tick_data['LastPrice']
        
        # 更新行情数据
        self.strategy.update_price(instrument, last_price)
        
        # 检查信号
        signal = self.strategy.check_signal(instrument)
        
        # 执行交易
        if signal:
            self.execute_signal(instrument, signal, last_price)
    
    def execute_signal(self, instrument, signal, price):
        """执行交易信号"""
        if signal == 'buy':
            self.trader_api.insert_order(
                instrument, 'buy', 'open', price, 1
            )
        
        elif signal == 'sell':
            if instrument in self.positions:
                self.trader_api.insert_order(
                    instrument, 'sell', 'close', price, 
                    self.positions[instrument]['volume']
                )
    
    def start(self, instruments):
        """启动系统"""
        # 订阅行情
        self.market_api.subscribe(instruments)
        
        self.running = True
        print("自动交易系统已启动")
    
    def stop(self):
        """停止系统"""
        self.running = False
        print("自动交易系统已停止")
```

## 四、风险管理

### 自动风控

```python
class AutoRiskControl:
    """自动风控"""
    
    def __init__(self, max_position=5, max_daily_loss=10000):
        """
        参数：
        - max_position: 最大持仓手数
        - max_daily_loss: 日最大亏损
        """
        self.max_position = max_position
        self.max_daily_loss = max_daily_loss
        
        self.daily_pnl = 0
        self.current_position = 0
    
    def can_trade(self, direction):
        """检查是否可以交易"""
        # 检查持仓限制
        if direction == 'buy':
            if self.current_position >= self.max_position:
                print("风控：持仓已达上限")
                return False
        
        # 检查日亏损限制
        if self.daily_pnl < -self.max_daily_loss:
            print("风控：已达日亏损上限")
            return False
        
        return True
    
    def update_position(self, direction, volume):
        """更新持仓"""
        if direction == 'buy':
            self.current_position += volume
        else:
            self.current_position -= volume
    
    def update_pnl(self, pnl):
        """更新盈亏"""
        self.daily_pnl += pnl
    
    def reset_daily(self):
        """每日重置"""
        self.daily_pnl = 0
```

## 五、注意事项

### 开通条件

```
程序化交易开通条件：

1. 资金门槛
   - 一般50万以上
   - 部分期货公司较低

2. 签署协议
   - 程序化交易风险揭示书
   - 授权协议

3. 技术准备
   - 固定IP地址
   - 稳定网络环境

4. 合规要求
   - 遵守交易所规则
   - 不得违规高频交易
```

### 风险提示

```
程序化交易风险：

1. 技术风险
   - 网络中断
   - 服务器故障
   - 程序bug

2. 策略风险
   - 策略失效
   - 参数错误
   - 市场异常

3. 操作风险
   - 下单错误
   - 撤单失败
   - 持仓管理不当

4. 合规风险
   - 异常交易监控
   - 报备要求
   - 交易限制
```

## 🎯 Try It Now

### 练习 1：了解CTP

```
请向AI询问：

1. 什么是CTP接口？
2. 如何开通程序化交易权限？
3. 需要什么技术准备？
```

### 练习 2：模拟接口调用

```python
# 模拟接口调用流程
trader = CTPTrader('tcp://xxx', 'broker', 'account', 'pwd')
trader.connect()
trader.login()
trader.query_account()
```

### 练习 3：设计风控系统

```
请设计一个简单的风控系统：

要求：
1. 最大持仓限制
2. 日亏损限制
3. 异常情况处理
```

## 常见问题

### Q: 没有资金门槛怎么办？

**A: 可以使用模拟盘测试。**

- 期货公司提供模拟账号
- 可以测试策略和代码
- 熟悉后再实盘

### Q: CTP API难学吗？

**A: 有一定门槛，但可以逐步学习。**

- 先用模拟盘熟悉
- 参考官方文档和示例
- 有问题问AI

### Q: 程序化交易合法吗？

**A: 合法，但需要合规。**

- 向期货公司报备
- 遵守交易所规则
- 不得违规操作

## 下一章预告

你已经了解程序化交易接口了。下一章学习高频交易的基础知识。

下一章，我们学习 **高频交易基础**：
- 高频交易概念
- 延迟优化
- 订单簿策略

继续 → [高频交易基础](31-high-frequency.html)