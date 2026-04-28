---
difficulty: "advanced"
estimated_time: "80分钟"
---

> 🔴 **高级** | ⏱ 80 分钟

**你将学会：** 理解风险管理的重要性，学会仓位管理和止损策略，建立资金管理体系。

# 风险管理

## 为什么风险管理重要？

```
交易真相：

10次交易，9次盈利，每次赚10%：
总盈利 = 10% × 9 = 90%

但如果1次亏损50%：
最终资金 = (1 + 90%) × (1 - 50%) = 95%

即使90%胜率，一次大亏损可能抹平所有盈利！

风险管理的目的：
1. 避免单次大亏损
2. 控制整体风险
3. 保护本金，长期生存
```

## 一、仓位管理

### 什么是仓位？

```
仓位 = 实际投入资金 / 总资金

例子：
总资金：10万
做1手螺纹钢（保证金4000）
仓位 = 4000 / 100000 = 4%
```

### 仓位管理方法

| 方法 | 说明 | 特点 |
|------|------|------|
| **固定仓位** | 每次交易固定手数 | 简单，但风险不均 |
| **固定比例** | 每次用总资金的固定比例 | 风险均匀 |
| **凯利公式** | 根据胜率和赔率计算 | 理论最优，实际难用 |
| **风险平价** | 根据波动分配 | 专业常用 |

### 固定比例仓位

```python
"""
固定比例仓位管理
文件：position_management.py
"""

class FixedRatioPosition:
    """固定比例仓位管理"""
    
    def __init__(self, total_capital, risk_ratio=0.02):
        """
        参数：
        - total_capital: 总资金
        - risk_ratio: 单笔风险比例（默认2%）
        """
        self.total_capital = total_capital
        self.risk_ratio = risk_ratio
    
    def calculate_position(self, entry_price, stop_loss_price, lot_size=10):
        """
        计算仓位
        
        参数：
        - entry_price: 入场价格
        - stop_loss_price: 止损价格
        - lot_size: 每手数量
        
        返回：
        - 建议手数
        """
        # 单笔最大亏损
        max_loss = self.total_capital * self.risk_ratio
        
        # 每手最大亏损
        loss_per_lot = abs(entry_price - stop_loss_price) * lot_size
        
        # 计算手数
        lots = int(max_loss / loss_per_lot) if loss_per_lot > 0 else 0
        
        # 计算实际风险
        actual_risk = lots * loss_per_lot
        actual_risk_ratio = actual_risk / self.total_capital * 100
        
        return {
            '建议手数': lots,
            '最大亏损': max_loss,
            '每手亏损': loss_per_lot,
            '实际风险比例': actual_risk_ratio
        }

# 使用示例
if __name__ == "__main__":
    position = FixedRatioPosition(100000, risk_ratio=0.02)
    
    result = position.calculate_position(
        entry_price=3800,
        stop_loss_price=3700,
        lot_size=10
    )
    
    print(f"总资金: 100000元")
    print(f"入场价格: 3800")
    print(f"止损价格: 3700")
    print(f"建议手数: {result['建议手数']}")
    print(f"实际风险: {result['实际风险比例']:.2f}%")
```

### 波动率调整仓位

```python
"""
波动率调整仓位
"""

class VolatilityAdjustedPosition:
    """波动率调整仓位"""
    
    def __init__(self, total_capital, target_volatility=0.02):
        """
        参数：
        - total_capital: 总资金
        - target_volatility: 目标波动率
        """
        self.total_capital = total_capital
        self.target_volatility = target_volatility
    
    def calculate_position(self, historical_prices, lot_size=10):
        """
        根据历史波动率计算仓位
        
        参数：
        - historical_prices: 历史价格序列
        - lot_size: 每手数量
        """
        import numpy as np
        
        # 计算日收益率
        returns = historical_prices.pct_change().dropna()
        
        # 计算年化波动率
        daily_vol = returns.std()
        annual_vol = daily_vol * np.sqrt(252)
        
        # 计算仓位比例
        position_ratio = self.target_volatility / annual_vol
        
        # 限制仓位比例
        position_ratio = min(position_ratio, 0.3)  # 最高30%
        
        # 计算手数（假设当前价格）
        current_price = historical_prices.iloc[-1]
        margin_per_lot = current_price * lot_size * 0.1
        max_lots = int(self.total_capital * position_ratio / margin_per_lot)
        
        return {
            '年化波动率': annual_vol,
            '建议仓位比例': position_ratio * 100,
            '建议手数': max_lots
        }
```

## 二、止损策略

### 止损类型

| 类型 | 说明 | 优点 | 缺点 |
|------|------|------|------|
| **固定比例止损** | 亏损X%止损 | 简单 | 可能太紧或太宽 |
| **技术止损** | 跌破支撑位止损 | 结合技术 | 支撑位可能失效 |
| **波动止损** | 基于ATR止损 | 适应波动 | 计算复杂 |
| **时间止损** | 持仓N天止损 | 避免长期套牢 | 可能错过反转 |

### 固定比例止损

```python
class FixedStopLoss:
    """固定比例止损"""
    
    def __init__(self, stop_loss_pct=0.03):
        """
        参数：
        - stop_loss_pct: 止损比例（默认3%）
        """
        self.stop_loss_pct = stop_loss_pct
    
    def calculate_stop_price(self, entry_price, direction='long'):
        """
        计算止损价格
        
        参数：
        - entry_price: 入场价格
        - direction: 方向（long/short）
        
        返回：
        - 止损价格
        """
        if direction == 'long':
            return entry_price * (1 - self.stop_loss_pct)
        else:
            return entry_price * (1 + self.stop_loss_pct)
    
    def check_stop_loss(self, entry_price, current_price, direction='long'):
        """
        检查是否触发止损
        
        返回：
        - 是否触发止损
        - 当前盈亏比例
        """
        if direction == 'long':
            pnl_pct = (current_price - entry_price) / entry_price
        else:
            pnl_pct = (entry_price - current_price) / entry_price
        
        triggered = pnl_pct <= -self.stop_loss_pct
        
        return triggered, pnl_pct
```

### ATR止损

```python
class ATRStopLoss:
    """ATR止损"""
    
    def __init__(self, atr_multiplier=2):
        """
        参数：
        - atr_multiplier: ATR倍数
        """
        self.atr_multiplier = atr_multiplier
    
    def calculate_atr(self, high, low, close, period=14):
        """计算ATR"""
        import numpy as np
        
        tr1 = high - low
        tr2 = abs(high - close.shift(1))
        tr3 = abs(low - close.shift(1))
        
        tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
        atr = tr.rolling(window=period).mean()
        
        return atr
    
    def calculate_stop_price(self, entry_price, atr, direction='long'):
        """计算止损价格"""
        if direction == 'long':
            return entry_price - atr * self.atr_multiplier
        else:
            return entry_price + atr * self.atr_multiplier
```

### 移动止损

```python
class TrailingStopLoss:
    """移动止损"""
    
    def __init__(self, trail_pct=0.03):
        """
        参数：
        - trail_pct: 移动止损比例
        """
        self.trail_pct = trail_pct
        self.highest_price = None
    
    def update(self, current_price, direction='long'):
        """
        更新止损
        
        参数：
        - current_price: 当前价格
        - direction: 方向
        
        返回：
        - 是否触发止损
        - 当前止损价格
        """
        if self.highest_price is None:
            self.highest_price = current_price
            return False, self.calculate_stop_price()
        
        if direction == 'long':
            # 多头：价格上涨时更新最高价
            if current_price > self.highest_price:
                self.highest_price = current_price
            
            stop_price = self.highest_price * (1 - self.trail_pct)
            triggered = current_price <= stop_price
        
        else:
            # 空头：价格下跌时更新最低价
            if current_price < self.highest_price:
                self.highest_price = current_price
            
            stop_price = self.highest_price * (1 + self.trail_pct)
            triggered = current_price >= stop_price
        
        return triggered, stop_price
    
    def calculate_stop_price(self):
        """计算当前止损价格"""
        if self.highest_price is None:
            return None
        return self.highest_price * (1 - self.trail_pct)
```

## 三、资金管理

### 资金管理原则

```
原则1：不要满仓
- 永远保留一部分现金
- 应对意外情况和机会

原则2：单笔风险有限
- 单笔最大亏损不超过总资金2%
- 避免一次交易重伤

原则3：总风险有限
- 所有持仓总风险不超过总资金10%
- 避免系统性风险

原则4：盈利后可加仓
- 用盈利的钱加仓
- 不要亏损加仓

原则5：亏损后减仓
- 连续亏损时减小仓位
- 保护本金
```

### 资金管理器

```python
"""
资金管理器
文件：money_management.py
"""

class MoneyManager:
    """资金管理器"""
    
    def __init__(self, total_capital, 
                 max_single_risk=0.02, 
                 max_total_risk=0.10,
                 max_position_ratio=0.30):
        """
        参数：
        - total_capital: 总资金
        - max_single_risk: 单笔最大风险比例
        - max_total_risk: 总风险比例
        - max_position_ratio: 最大仓位比例
        """
        self.total_capital = total_capital
        self.max_single_risk = max_single_risk
        self.max_total_risk = max_total_risk
        self.max_position_ratio = max_position_ratio
        
        self.positions = {}  # 持仓记录
        self.current_risk = 0  # 当前总风险
    
    def can_open_position(self, symbol, risk_amount):
        """
        检查是否可以开仓
        
        参数：
        - symbol: 品种代码
        - risk_amount: 拟开仓风险金额
        
        返回：
        - 是否可以开仓
        - 原因
        """
        # 检查单笔风险
        if risk_amount > self.total_capital * self.max_single_risk:
            return False, "单笔风险超过限制"
        
        # 检查总风险
        if self.current_risk + risk_amount > self.total_capital * self.max_total_risk:
            return False, "总风险超过限制"
        
        return True, "可以开仓"
    
    def open_position(self, symbol, lots, entry_price, stop_loss_price):
        """开仓"""
        # 计算风险
        risk_per_lot = abs(entry_price - stop_loss_price) * 10
        total_risk = risk_per_lot * lots
        
        # 检查是否可以开仓
        can_open, reason = self.can_open_position(symbol, total_risk)
        
        if can_open:
            self.positions[symbol] = {
                'lots': lots,
                'entry_price': entry_price,
                'stop_loss_price': stop_loss_price,
                'risk': total_risk
            }
            self.current_risk += total_risk
            return True, reason
        else:
            return False, reason
    
    def close_position(self, symbol):
        """平仓"""
        if symbol in self.positions:
            self.current_risk -= self.positions[symbol]['risk']
            del self.positions[symbol]
    
    def update_stop_loss(self, symbol, new_stop_loss):
        """更新止损"""
        if symbol in self.positions:
            pos = self.positions[symbol]
            old_risk = pos['risk']
            
            # 重新计算风险
            new_risk = abs(pos['entry_price'] - new_stop_loss) * 10 * pos['lots']
            
            # 更新
            pos['stop_loss_price'] = new_stop_loss
            pos['risk'] = new_risk
            
            self.current_risk = self.current_risk - old_risk + new_risk
    
    def get_status(self):
        """获取当前状态"""
        return {
            '总资金': self.total_capital,
            '当前持仓': len(self.positions),
            '当前风险': self.current_risk,
            '风险比例': self.current_risk / self.total_capital * 100,
            '可用资金': self.total_capital * self.max_position_ratio - self.current_risk
        }
```

## 四、风险监控

### 风险监控指标

| 指标 | 说明 | 警戒值 |
|------|------|--------|
| **单笔风险** | 单笔交易最大亏损占比 | > 2% |
| **总风险** | 所有持仓风险占比 | > 10% |
| **最大回撤** | 从高点到低点跌幅 | > 20% |
| **连续亏损** | 连续亏损次数 | > 5次 |
| **仓位比例** | 总仓位/总资金 | > 50% |

### 风险监控代码

```python
class RiskMonitor:
    """风险监控"""
    
    def __init__(self, money_manager):
        self.money_manager = money_manager
        self.alerts = []
    
    def check_risk(self, current_capital):
        """检查风险"""
        status = self.money_manager.get_status()
        
        # 检查各项指标
        self._check_drawdown(current_capital)
        self._check_position_ratio(status)
        self._check_risk_ratio(status)
        
        return self.alerts
    
    def _check_drawdown(self, current_capital):
        """检查回撤"""
        drawdown = (self.money_manager.total_capital - current_capital) / self.money_manager.total_capital
        
        if drawdown > 0.2:
            self.alerts.append({
                'type': 'CRITICAL',
                'message': f'回撤超过20%，当前回撤: {drawdown*100:.1f}%',
                'action': '建议减仓或暂停交易'
            })
        elif drawdown > 0.1:
            self.alerts.append({
                'type': 'WARNING',
                'message': f'回撤超过10%，当前回撤: {drawdown*100:.1f}%',
                'action': '注意风险控制'
            })
    
    def _check_position_ratio(self, status):
        """检查仓位比例"""
        position_ratio = status['当前风险'] / status['总资金']
        
        if position_ratio > 0.3:
            self.alerts.append({
                'type': 'WARNING',
                'message': f'仓位比例较高: {position_ratio*100:.1f}%',
                'action': '考虑降低仓位'
            })
    
    def _check_risk_ratio(self, status):
        """检查风险比例"""
        if status['风险比例'] > 10:
            self.alerts.append({
                'type': 'WARNING',
                'message': f'总风险比例过高: {status["风险比例"]:.1f}%',
                'action': '考虑减少持仓'
            })
```

## 🎯 Try It Now

### 练习 1：计算仓位

```python
from position_management import FixedRatioPosition

position = FixedRatioPosition(100000, risk_ratio=0.02)

result = position.calculate_position(
    entry_price=3800,
    stop_loss_price=3700,
    lot_size=10
)

print(result)
```

### 练习 2：设置止损

```python
from position_management import FixedStopLoss

stop_loss = FixedStopLoss(stop_loss_pct=0.03)

entry = 3800
stop_price = stop_loss.calculate_stop_price(entry, direction='long')
print(f"入场: {entry}, 止损: {stop_price}")
```

### 练习 3：使用资金管理器

```python
from money_management import MoneyManager

manager = MoneyManager(100000)

# 尝试开仓
can_open, reason = manager.open_position(
    symbol='RB0',
    lots=2,
    entry_price=3800,
    stop_loss_price=3700
)

print(f"开仓结果: {can_open}, 原因: {reason}")
print(f"当前状态: {manager.get_status()}")
```

## 常见问题

### Q: 止损比例设多少合适？

**A: 一般建议2%-5%。**

- 波动大的品种（镍、原油）：5%
- 波动中的品种（螺纹钢）：3%
- 波动小的品种（玉米）：2%

### Q: 止损后价格反弹怎么办？

**A: 这是正常现象，接受它。**

- 止损是为了保护本金
- 有些止损会"假突破"
- 长期看止损是必要的

### Q: 仓位太轻赚不到钱？

**A: 宁可少赚，不要大亏。**

- 小仓位可以长期生存
- 大仓位一次就可能出局
- 先活下来，再追求收益

## 下一章预告

你已经掌握风险管理了。下一章学习如何用机器学习提升策略。

下一章，我们学习 **机器学习应用**：
- 机器学习基本概念
- 用AI预测价格方向
- 特征工程方法

继续 → [机器学习应用](24-machine-learning.html)