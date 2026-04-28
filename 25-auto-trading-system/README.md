---
difficulty: "advanced"
estimated_time: "100分钟"
---

> 🔴 **高级** | ⏱ 100 分钟

**你将学会：** 了解自动化交易系统的架构，学会搭建完整的交易系统框架。

# 自动化交易系统

## 系统架构概述

```
完整交易系统架构：

┌────────────────────────────────────────────────────┐
│                    交易系统                         │
├────────────┬────────────┬────────────┬─────────────┤
│  数据模块  │  策略模块  │  风控模块  │  执行模块   │
│            │            │            │             │
│ 数据获取   │ 信号生成   │ 仓位管理   │ 订单管理    │
│ 数据存储   │ 回测引擎   │ 止损管理   │ 执行接口    │
│ 数据处理   │ 策略管理   │ 风险监控   │ 成交确认    │
└────────────┴────────────┴────────────┴─────────────┘
```

## 一、数据模块

### 数据管理器

```python
"""
数据管理器
文件：system/data_manager.py
"""

import pandas as pd
import akshare as ak
from datetime import datetime, timedelta
import os

class DataManager:
    """数据管理器"""
    
    def __init__(self, data_dir='data'):
        self.data_dir = data_dir
        os.makedirs(data_dir, exist_ok=True)
        self.cache = {}  # 内存缓存
    
    def get_price_data(self, symbol, start_date=None, end_date=None, use_cache=True):
        """
        获取价格数据
        
        参数：
        - symbol: 品种代码
        - start_date: 开始日期
        - end_date: 结束日期
        - use_cache: 是否使用缓存
        """
        # 检查缓存
        cache_key = f"{symbol}_{start_date}_{end_date}"
        if use_cache and cache_key in self.cache:
            return self.cache[cache_key]
        
        # 尝试从本地文件读取
        file_path = os.path.join(self.data_dir, f'{symbol}.csv')
        
        if os.path.exists(file_path):
            df = pd.read_csv(file_path)
            df['日期'] = pd.to_datetime(df['日期'])
            
            if start_date:
                df = df[df['日期'] >= pd.to_datetime(start_date)]
            if end_date:
                df = df[df['日期'] <= pd.to_datetime(end_date)]
        else:
            # 从网络获取
            df = self._fetch_from_api(symbol)
            df.to_csv(file_path, index=False)
        
        # 缓存
        self.cache[cache_key] = df
        
        return df
    
    def _fetch_from_api(self, symbol):
        """从API获取数据"""
        df = ak.futures_main_sina(symbol=symbol)
        df.columns = ['日期', '开盘价', '最高价', '最低价', '收盘价', '成交量', '持仓量']
        df['日期'] = pd.to_datetime(df['日期'])
        df = df.sort_values('日期')
        return df
    
    def update_data(self, symbol):
        """更新数据"""
        file_path = os.path.join(self.data_dir, f'{symbol}.csv')
        
        if os.path.exists(file_path):
            df_local = pd.read_csv(file_path)
            df_local['日期'] = pd.to_datetime(df_local['日期'])
            last_date = df_local['日期'].max()
            
            # 获取新数据
            df_new = self._fetch_from_api(symbol)
            df_new = df_new[df_new['日期'] > last_date]
            
            if len(df_new) > 0:
                df = pd.concat([df_local, df_new], ignore_index=True)
                df.to_csv(file_path, index=False)
                print(f"更新 {len(df_new)} 条数据")
        else:
            df = self._fetch_from_api(symbol)
            df.to_csv(file_path, index=False)
            print(f"下载 {len(df)} 条数据")
    
    def update_all(self, symbols):
        """更新所有品种数据"""
        for symbol in symbols:
            try:
                self.update_data(symbol)
            except Exception as e:
                print(f"{symbol} 更新失败: {e}")
```

## 二、策略模块

### 策略基类

```python
"""
策略基类
文件：system/strategy_base.py
"""

from abc import ABC, abstractmethod
import pandas as pd

class StrategyBase(ABC):
    """策略基类"""
    
    def __init__(self, params=None):
        self.params = params or {}
    
    @abstractmethod
    def generate_signals(self, df):
        """
        生成信号
        
        参数：
        - df: 价格数据
        
        返回：
        - DataFrame 包含信号列
        """
        pass
    
    def get_name(self):
        """获取策略名称"""
        return self.__class__.__name__
    
    def get_params(self):
        """获取策略参数"""
        return self.params


class MAStrategy(StrategyBase):
    """均线策略"""
    
    def __init__(self, ma_window=20, stop_loss_pct=0.03, stop_profit_pct=0.05):
        super().__init__({
            'ma_window': ma_window,
            'stop_loss_pct': stop_loss_pct,
            'stop_profit_pct': stop_profit_pct
        })
        self.ma_window = ma_window
        self.stop_loss_pct = stop_loss_pct
        self.stop_profit_pct = stop_profit_pct
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        
        # 计算均线
        df['MA'] = df['收盘价'].rolling(window=self.ma_window).mean()
        
        # 生成信号
        signals = []
        positions = []
        entry_prices = []
        
        current_position = 0
        entry_price = 0
        
        for i in range(len(df)):
            close = df['收盘价'].iloc[i]
            ma = df['MA'].iloc[i]
            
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
        
        df['信号'] = signals
        df['持仓状态'] = positions
        df['入场价格'] = entry_prices
        
        return df
```

### 策略管理器

```python
"""
策略管理器
文件：system/strategy_manager.py
"""

class StrategyManager:
    """策略管理器"""
    
    def __init__(self):
        self.strategies = {}
    
    def add_strategy(self, name, strategy):
        """添加策略"""
        self.strategies[name] = strategy
    
    def remove_strategy(self, name):
        """移除策略"""
        if name in self.strategies:
            del self.strategies[name]
    
    def get_strategy(self, name):
        """获取策略"""
        return self.strategies.get(name)
    
    def run_strategy(self, name, df):
        """运行策略"""
        strategy = self.get_strategy(name)
        if strategy:
            return strategy.generate_signals(df)
        return None
    
    def run_all(self, df):
        """运行所有策略"""
        results = {}
        for name, strategy in self.strategies.items():
            results[name] = strategy.generate_signals(df)
        return results
```

## 三、风控模块

### 风险控制器

```python
"""
风险控制器
文件：system/risk_controller.py
"""

class RiskController:
    """风险控制器"""
    
    def __init__(self, total_capital, 
                 max_single_risk=0.02,
                 max_total_risk=0.10,
                 max_position_ratio=0.30):
        """
        参数：
        - total_capital: 总资金
        - max_single_risk: 单笔最大风险
        - max_total_risk: 总风险上限
        - max_position_ratio: 最大仓位比例
        """
        self.total_capital = total_capital
        self.max_single_risk = max_single_risk
        self.max_total_risk = max_total_risk
        self.max_position_ratio = max_position_ratio
        
        self.positions = {}
        self.current_risk = 0
    
    def can_open_position(self, symbol, risk_amount):
        """检查是否可以开仓"""
        # 检查单笔风险
        if risk_amount > self.total_capital * self.max_single_risk:
            return False, "单笔风险超限"
        
        # 检查总风险
        if self.current_risk + risk_amount > self.total_capital * self.max_total_risk:
            return False, "总风险超限"
        
        return True, "允许开仓"
    
    def calculate_position_size(self, entry_price, stop_loss_price, lot_size=10):
        """计算仓位大小"""
        max_loss = self.total_capital * self.max_single_risk
        loss_per_lot = abs(entry_price - stop_loss_price) * lot_size
        
        if loss_per_lot == 0:
            return 0
        
        lots = int(max_loss / loss_per_lot)
        return lots
    
    def open_position(self, symbol, lots, entry_price, stop_loss_price):
        """开仓记录"""
        risk = abs(entry_price - stop_loss_price) * 10 * lots
        
        can_open, reason = self.can_open_position(symbol, risk)
        
        if can_open:
            self.positions[symbol] = {
                'lots': lots,
                'entry_price': entry_price,
                'stop_loss': stop_loss_price,
                'risk': risk
            }
            self.current_risk += risk
        
        return can_open, reason
    
    def close_position(self, symbol):
        """平仓记录"""
        if symbol in self.positions:
            self.current_risk -= self.positions[symbol]['risk']
            del self.positions[symbol]
    
    def get_status(self):
        """获取状态"""
        return {
            '总资金': self.total_capital,
            '持仓数量': len(self.positions),
            '当前风险': self.current_risk,
            '风险比例': self.current_risk / self.total_capital * 100
        }
```

## 四、执行模块

### 订单管理

```python
"""
订单管理
文件：system/order_manager.py
"""

from datetime import datetime
from enum import Enum

class OrderStatus(Enum):
    PENDING = 'pending'
    FILLED = 'filled'
    CANCELLED = 'cancelled'

class Order:
    """订单"""
    
    def __init__(self, symbol, direction, lots, price, order_type='limit'):
        self.order_id = datetime.now().strftime('%Y%m%d%H%M%S%f')
        self.symbol = symbol
        self.direction = direction  # 'buy' or 'sell'
        self.lots = lots
        self.price = price
        self.order_type = order_type  # 'limit' or 'market'
        self.status = OrderStatus.PENDING
        self.create_time = datetime.now()
        self.fill_time = None
        self.fill_price = None
    
    def fill(self, fill_price):
        """成交"""
        self.status = OrderStatus.FILLED
        self.fill_time = datetime.now()
        self.fill_price = fill_price
    
    def cancel(self):
        """取消"""
        self.status = OrderStatus.CANCELLED


class OrderManager:
    """订单管理器"""
    
    def __init__(self):
        self.orders = {}
    
    def create_order(self, symbol, direction, lots, price=None):
        """创建订单"""
        order = Order(symbol, direction, lots, price)
        self.orders[order.order_id] = order
        return order
    
    def get_order(self, order_id):
        """获取订单"""
        return self.orders.get(order_id)
    
    def get_pending_orders(self):
        """获取待成交订单"""
        return [o for o in self.orders.values() if o.status == OrderStatus.PENDING]
    
    def get_filled_orders(self):
        """获取已成交订单"""
        return [o for o in self.orders.values() if o.status == OrderStatus.FILLED]
```

### 交易执行器

```python
"""
交易执行器
文件：system/executor.py
"""

from order_manager import OrderManager

class TradingExecutor:
    """交易执行器"""
    
    def __init__(self, risk_controller, dry_run=True):
        """
        参数：
        - risk_controller: 风险控制器
        - dry_run: 是否模拟运行（不实际下单）
        """
        self.risk_controller = risk_controller
        self.dry_run = dry_run
        self.order_manager = OrderManager()
        self.position_manager = {}  # 持仓管理
    
    def execute_signal(self, symbol, signal, current_price):
        """
        执行信号
        
        参数：
        - symbol: 品种
        - signal: 信号（买入/卖出）
        - current_price: 当前价格
        """
        if signal == '买入':
            return self._execute_buy(symbol, current_price)
        elif signal in ['卖出', '止损卖出', '止盈卖出']:
            return self._execute_sell(symbol, current_price)
        else:
            return None
    
    def _execute_buy(self, symbol, price):
        """执行买入"""
        # 计算止损价
        stop_loss_price = price * 0.97  # 默认3%止损
        
        # 计算仓位
        lots = self.risk_controller.calculate_position_size(price, stop_loss_price)
        
        if lots <= 0:
            print("仓位为0，不开仓")
            return None
        
        # 风险检查
        risk = abs(price - stop_loss_price) * 10 * lots
        can_open, reason = self.risk_controller.can_open_position(symbol, risk)
        
        if not can_open:
            print(f"风控拒绝: {reason}")
            return None
        
        # 创建订单
        order = self.order_manager.create_order(symbol, 'buy', lots, price)
        
        if self.dry_run:
            # 模拟成交
            order.fill(price)
            print(f"[模拟] 买入 {symbol} {lots}手 @ {price}")
        else:
            # 实际下单（需要期货公司接口）
            print(f"[实盘] 买入订单已创建，等待成交")
        
        # 记录持仓
        self.risk_controller.open_position(symbol, lots, price, stop_loss_price)
        self.position_manager[symbol] = {
            'lots': lots,
            'entry_price': price,
            'stop_loss': stop_loss_price
        }
        
        return order
    
    def _execute_sell(self, symbol, price):
        """执行卖出"""
        if symbol not in self.position_manager:
            print(f"没有 {symbol} 持仓")
            return None
        
        position = self.position_manager[symbol]
        lots = position['lots']
        
        # 创建订单
        order = self.order_manager.create_order(symbol, 'sell', lots, price)
        
        if self.dry_run:
            # 模拟成交
            order.fill(price)
            profit = (price - position['entry_price']) * 10 * lots
            print(f"[模拟] 卖出 {symbol} {lots}手 @ {price}, 盈亏: {profit:.0f}")
        else:
            print(f"[实盘] 卖出订单已创建，等待成交")
        
        # 清除持仓
        self.risk_controller.close_position(symbol)
        del self.position_manager[symbol]
        
        return order
```

## 五、系统整合

### 交易系统主类

```python
"""
交易系统主类
文件：system/trading_system.py
"""

from data_manager import DataManager
from strategy_manager import StrategyManager
from risk_controller import RiskController
from executor import TradingExecutor

class TradingSystem:
    """交易系统"""
    
    def __init__(self, config):
        """
        参数：
        - config: 配置字典
        """
        self.config = config
        
        # 初始化各模块
        self.data_manager = DataManager(config.get('data_dir', 'data'))
        self.strategy_manager = StrategyManager()
        self.risk_controller = RiskController(
            total_capital=config.get('initial_capital', 100000),
            max_single_risk=config.get('max_single_risk', 0.02),
            max_total_risk=config.get('max_total_risk', 0.10)
        )
        self.executor = TradingExecutor(
            self.risk_controller,
            dry_run=config.get('dry_run', True)
        )
        
        self.running = False
    
    def add_strategy(self, name, strategy):
        """添加策略"""
        self.strategy_manager.add_strategy(name, strategy)
    
    def run_daily(self, symbols):
        """
        运行每日任务
        
        参数：
        - symbols: 品种列表
        """
        print(f"\n{'='*60}")
        print(f"运行时间: {datetime.now().strftime('%Y-%m-%d %H:%M')}")
        print(f"{'='*60}")
        
        # 1. 更新数据
        print("\n1. 更新数据")
        self.data_manager.update_all(symbols)
        
        # 2. 生成信号
        print("\n2. 生成信号")
        for symbol in symbols:
            df = self.data_manager.get_price_data(symbol)
            
            # 运行所有策略
            results = self.strategy_manager.run_all(df)
            
            # 输出最新信号
            latest_price = df['收盘价'].iloc[-1]
            print(f"\n{symbol} (价格: {latest_price}):")
            
            for strategy_name, result in results.items():
                latest_signal = result['信号'].iloc[-1]
                print(f"  {strategy_name}: {latest_signal}")
                
                # 执行信号（如果是重要信号）
                if latest_signal in ['买入', '卖出', '止损卖出', '止盈卖出']:
                    self.executor.execute_signal(symbol, latest_signal, latest_price)
        
        # 3. 输出状态
        print("\n3. 当前状态")
        status = self.risk_controller.get_status()
        for key, value in status.items():
            print(f"  {key}: {value}")
    
    def start(self, symbols, schedule_time='09:00'):
        """启动定时运行"""
        import schedule
        import time
        
        schedule.every().day.at(schedule_time).do(
            lambda: self.run_daily(symbols)
        )
        
        print(f"系统已启动，每天 {schedule_time} 运行")
        self.running = True
        
        while self.running:
            schedule.run_pending()
            time.sleep(60)
    
    def stop(self):
        """停止运行"""
        self.running = False
        print("系统已停止")


# 使用示例
if __name__ == "__main__":
    # 配置
    config = {
        'initial_capital': 100000,
        'data_dir': 'data',
        'dry_run': True,  # 模拟运行
        'max_single_risk': 0.02,
        'max_total_risk': 0.10
    }
    
    # 创建系统
    system = TradingSystem(config)
    
    # 添加策略
    from strategy_base import MAStrategy
    system.add_strategy('均线策略', MAStrategy(ma_window=20))
    
    # 运行一次
    symbols = ['RB0', 'M0']
    system.run_daily(symbols)
    
    # 或启动定时运行
    # system.start(symbols, '08:30')
```

## 🎯 Try It Now

### 练习 1：运行完整系统

```python
from system.trading_system import TradingSystem
from system.strategy_base import MAStrategy

config = {
    'initial_capital': 100000,
    'dry_run': True
}

system = TradingSystem(config)
system.add_strategy('均线策略', MAStrategy(20))

# 运行一次
system.run_daily(['RB0'])
```

### 练习 2：理解系统架构

```
请向AI解释：

1. 交易系统包含哪些模块？
2. 各模块的职责是什么？
3. 数据是如何在各模块间流动的？
```

### 练习 3：扩展系统

```
请帮我设计一个新功能：

需求：每天收盘后自动发送邮件报告
包含：
- 今日信号
- 当前持仓
- 账户状态

请给出：
1. 实现思路
2. 代码框架
```

## 常见问题

### Q: 这个系统能直接实盘用吗？

**A: 这是框架，实际使用需要：**

1. 接入真实交易接口
2. 完善风控逻辑
3. 添加异常处理
4. 小资金测试

### Q: 系统运行出错怎么办？

**A: 做好日志和监控**

- 记录详细日志
- 设置错误告警
- 定期检查系统状态

### Q: 如何接入期货公司接口？

**A: 需要：**

1. 开通程序化交易权限
2. 获取API文档
3. 实现接口对接代码

不同期货公司接口不同，需要具体对接。

## 下一章预告

你已经了解交易系统架构了。下一章学习如何优化和提升策略性能。

下一章，我们学习 **策略优化进阶**：
- 多策略组合
- 动态参数调整
- 适应市场变化

继续 → [策略优化进阶](26-strategy-optimization.html)