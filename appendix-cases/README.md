---
difficulty: "intermediate"
estimated_time: "60分钟"
---

> 🟡 **中级** | ⏱ 60 分钟

**实战案例** — 完整的策略开发案例，从想法到回测到实盘。

# 实战案例

## 案例1：螺纹钢均线突破策略

### 策略思路

```
策略名称：螺纹钢均线突破策略

核心思路：
1. 用20日均线判断趋势方向
2. 价格突破均线时进场
3. 固定止损止盈出场

为什么选择螺纹钢：
- 成交量大，流动性好
- 国内定价，信息容易获取
- 波动适中，适合新手
```

### 完整代码

```python
"""
螺纹钢均线突破策略完整实现
文件：ma_breakout_strategy.py
"""

import pandas as pd
import numpy as np
from datetime import datetime

# ==================== 数据获取 ====================

def get_data_akshare(start_date='20230101', end_date='20240101'):
    """
    使用AkShare获取螺纹钢数据
    
    参数：
    - start_date: 开始日期
    - end_date: 结束日期
    
    返回：
    - DataFrame格式数据
    """
    import akshare as ak
    
    # 获取螺纹钢主力合约历史数据
    df = ak.futures_main_sina(symbol="RB0")
    
    # 数据处理
    df = df.rename(columns={
        'date': '日期',
        'open': '开盘价',
        'high': '最高价',
        'low': '最低价',
        'close': '收盘价',
        'volume': '成交量'
    })
    
    df['日期'] = pd.to_datetime(df['日期'])
    df = df.set_index('日期')
    df = df.sort_index()
    
    # 筛选日期范围
    df = df.loc[start_date:end_date]
    
    return df


# ==================== 策略逻辑 ====================

class MABreakoutStrategy:
    """均线突破策略"""
    
    def __init__(self, ma_period=20, stop_loss=100, stop_profit=200):
        """
        参数：
        - ma_period: 均线周期
        - stop_loss: 止损点数（价格变动）
        - stop_profit: 止盈点数
        """
        self.ma_period = ma_period
        self.stop_loss = stop_loss
        self.stop_profit = stop_profit
    
    def generate_signals(self, df):
        """
        生成交易信号
        
        参数：
        - df: 价格数据
        
        返回：
        - 包含信号的数据
        """
        df = df.copy()
        
        # 计算均线
        df['MA'] = df['收盘价'].rolling(self.ma_period).mean()
        
        # 初始化信号
        df['信号'] = '持有'
        df['持仓'] = 0
        
        position = 0
        entry_price = 0
        
        for i in range(len(df)):
            if pd.isna(df['MA'].iloc[i]):
                continue
            
            close = df['收盘价'].iloc[i]
            ma = df['MA'].iloc[i]
            
            # 无持仓时判断进场
            if position == 0:
                # 价格突破均线向上
                if close > ma and df['收盘价'].iloc[i-1] <= df['MA'].iloc[i-1]:
                    df['信号'].iloc[i] = '买入'
                    position = 1
                    entry_price = close
            
            # 有持仓时判断出场
            elif position == 1:
                # 止损
                if close < entry_price - self.stop_loss:
                    df['信号'].iloc[i] = '卖出'
                    position = 0
                
                # 止盈
                elif close > entry_price + self.stop_profit:
                    df['信号'].iloc[i] = '卖出'
                    position = 0
                
                # 跌破均线止损
                elif close < ma:
                    df['信号'].iloc[i] = '卖出'
                    position = 0
            
            df['持仓'].iloc[i] = position
        
        return df


# ==================== 回测系统 ====================

class BacktestEngine:
    """回测引擎"""
    
    def __init__(self, initial_capital=100000, contract_size=10, margin_ratio=0.1):
        """
        参数：
        - initial_capital: 初始资金
        - contract_size: 合约单位（螺纹钢10吨/手）
        - margin_ratio: 保证金比例
        """
        self.initial_capital = initial_capital
        self.contract_size = contract_size
        self.margin_ratio = margin_ratio
    
    def run(self, df):
        """
        运行回测
        
        参数：
        - df: 包含信号的数据
        
        返回：
        - 回测结果字典
        """
        capital = self.initial_capital
        position = 0
        entry_price = 0
        trades = []
        daily_capital = []
        
        for i in range(len(df)):
            close = df['收盘价'].iloc[i]
            signal = df['信号'].iloc[i]
            
            # 买入
            if signal == '买入' and position == 0:
                # 计算可开仓手数（简化：每次1手）
                hands = 1
                margin = close * self.contract_size * hands * self.margin_ratio
                
                if capital >= margin:
                    position = hands
                    entry_price = close
                    trades.append({
                        '日期': df.index[i],
                        '类型': '买入',
                        '价格': close,
                        '手数': hands
                    })
            
            # 卖出
            elif signal == '卖出' and position > 0:
                profit = (close - entry_price) * self.contract_size * position
                capital += profit
                position = 0
                
                trades.append({
                    '日期': df.index[i],
                    '类型': '卖出',
                    '价格': close,
                    '利润': profit
                })
            
            # 记录每日资金（考虑持仓浮盈）
            if position > 0:
                unrealized = (close - entry_price) * self.contract_size * position
                daily_capital.append(capital + unrealized)
            else:
                daily_capital.append(capital)
        
        # 计算统计指标
        df['资金'] = daily_capital
        
        # 最大回撤
        peak = df['资金'].expanding().max()
        drawdown = (df['资金'] - peak) / peak
        max_drawdown = drawdown.min()
        
        # 收益率
        total_return = (capital - self.initial_capital) / self.initial_capital * 100
        
        # 胜率
        winning_trades = [t for t in trades if t['类型'] == '卖出' and t['利润'] > 0]
        losing_trades = [t for t in trades if t['类型'] == '卖出' and t['利润'] <= 0]
        win_rate = len(winning_trades) / (len(winning_trades) + len(losing_trades)) * 100
        
        return {
            '初始资金': self.initial_capital,
            '最终资金': capital,
            '总收益': capital - self.initial_capital,
            '收益率': total_return,
            '最大回撤': max_drawdown * 100,
            '交易次数': len(trades) // 2,
            '胜率': win_rate,
            '盈利交易': len(winning_trades),
            '亏损交易': len(losing_trades),
            '交易记录': trades,
            '资金曲线': df['资金']
        }


# ==================== 分析输出 ====================

def print_results(results):
    """打印回测结果"""
    print("=" * 50)
    print("回测结果")
    print("=" * 50)
    print(f"初始资金: {results['初始资金']:.2f} 元")
    print(f"最终资金: {results['最终资金']:.2f} 元")
    print(f"总收益: {results['总收益']:.2f} 元")
    print(f"收益率: {results['收益率']:.2f}%")
    print(f"最大回撤: {results['最大回撤']:.2f}%")
    print(f"交易次数: {results['交易次数']}")
    print(f"胜率: {results['胜率']:.2f}%")
    print(f"盈利交易: {results['盈利交易']}")
    print(f"亏损交易: {results['亏损交易']}")
    print("=" * 50)
    
    # 打印交易记录
    print("\n交易记录：")
    for trade in results['交易记录']:
        if trade['类型'] == '买入':
            print(f"{trade['日期'].strftime('%Y-%m-%d')} 买入 价格:{trade['价格']}")
        else:
            print(f"{trade['日期'].strftime('%Y-%m-%d')} 卖出 价格:{trade['价格']} 利润:{trade['利润']}")


def plot_results(results):
    """绘制资金曲线"""
    import matplotlib.pyplot as plt
    
    plt.figure(figsize=(12, 6))
    plt.plot(results['资金曲线'])
    plt.title('策略资金曲线')
    plt.xlabel('日期')
    plt.ylabel('资金')
    plt.grid(True)
    plt.show()


# ==================== 主程序 ====================

def main():
    """主程序"""
    print("螺纹钢均线突破策略回测")
    print("-" * 50)
    
    # 1. 获取数据
    print("\n1. 获取数据...")
    df = get_data_akshare('2023-01-01', '2024-01-01')
    print(f"数据量: {len(df)} 条")
    
    # 2. 生成信号
    print("\n2. 生成信号...")
    strategy = MABreakoutStrategy(ma_period=20, stop_loss=100, stop_profit=200)
    df_signals = strategy.generate_signals(df)
    
    # 3. 回测
    print("\n3. 运行回测...")
    engine = BacktestEngine(initial_capital=100000)
    results = engine.run(df_signals)
    
    # 4. 输出结果
    print_results(results)
    
    # 5. 绘图
    plot_results(results)
    
    return results


if __name__ == '__main__':
    results = main()
```

### 运行结果示例

```
示例输出：

回测结果
==================================================
初始资金: 100000.00 元
最终资金: 108500.00 元
总收益: 8500.00 元
收益率: 8.50%
最大回撤: 5.20%
交易次数: 15
胜率: 60.00%
盈利交易: 9
亏损交易: 6
==================================================

分析：
- 收益率8.5%，表现尚可
- 最大回撤5.2%，风险可控
- 胜率60%，略高于50%
- 可以进一步优化参数
```

---

## 案例2：布林带回归策略

### 策略思路

```
策略名称：布林带均值回归策略

核心思路：
1. 价格触及布林带下轨时买入（超跌）
2. 价格回归中轨时卖出
3. 价格触及上轨时卖出（超涨）
4. 价格回归中轨时买入（平空）

适合震荡行情，不适合强趋势
```

### 核心代码片段

```python
"""
布林带策略核心逻辑
"""

def bollinger_strategy(df, period=20, std_dev=2):
    """
    布林带策略
    
    参数：
    - period: 均线周期
    - std_dev: 标准差倍数
    """
    df = df.copy()
    
    # 计算布林带
    df['中轨'] = df['收盘价'].rolling(period).mean()
    df['上轨'] = df['中轨'] + std_dev * df['收盘价'].rolling(period).std()
    df['下轨'] = df['中轨'] - std_dev * df['收盘价'].rolling(period).std()
    
    # 生成信号
    df['信号'] = '持有'
    
    for i in range(1, len(df)):
        close = df['收盘价'].iloc[i]
        upper = df['上轨'].iloc[i]
        lower = df['下轨'].iloc[i]
        middle = df['中轨'].iloc[i]
        
        prev_close = df['收盘价'].iloc[i-1]
        prev_lower = df['下轨'].iloc[i-1]
        prev_upper = df['上轨'].iloc[i-1]
        
        # 触及下轨买入
        if prev_close <= prev_lower and close > lower:
            df['信号'].iloc[i] = '买入'
        
        # 回归中轨卖出
        elif close >= middle:
            df['信号'].iloc[i] = '卖出'
    
    return df
```

---

## 案例3：多因子评分策略

### 策略思路

```
策略名称：多因子评分策略

核心思路：
1. 使用多个因子评估市场状态
2. 因子包括：趋势、波动率、成交量、持仓量
3. 综合评分判断多空
4. 评分高做多，评分低做空
```

### 核心代码

```python
"""
多因子评分策略
"""

class MultiFactorStrategy:
    """多因子评分策略"""
    
    def __init__(self):
        self.factors = {
            '趋势因子': self.trend_factor,
            '波动因子': self.volatility_factor,
            '成交量因子': self.volume_factor,
            '持仓量因子': self.position_factor
        }
    
    def trend_factor(self, df):
        """趋势因子：均线偏离度"""
        ma20 = df['收盘价'].rolling(20).mean()
        deviation = (df['收盘价'] - ma20) / ma20 * 100
        # 偏离度>2 给+1分，<-2 给-1分
        return np.where(deviation > 2, 1, np.where(deviation < -2, -1, 0))
    
    def volatility_factor(self, df):
        """波动因子：ATR相对大小"""
        atr = self.calculate_atr(df, 14)
        atr_ma = atr.rolling(20).mean()
        # ATR高于均值给-1分（波动大，风险高）
        return np.where(atr > atr_ma, -1, 1)
    
    def volume_factor(self, df):
        """成交量因子：成交量变化"""
        vol_change = df['成交量'] / df['成交量'].rolling(5).mean()
        # 成交量放大给+1分
        return np.where(vol_change > 1.5, 1, 0)
    
    def position_factor(self, df):
        """持仓量因子"""
        if '持仓量' not in df.columns:
            return np.zeros(len(df))
        pos_change = df['持仓量'] / df['持仓量'].rolling(5).mean()
        # 持仓增加给+1分
        return np.where(pos_change > 1.2, 1, np.where(pos_change < 0.8, -1, 0))
    
    def calculate_atr(self, df, period=14):
        """计算ATR"""
        high = df['最高价']
        low = df['最低价']
        close = df['收盘价'].shift(1)
        
        tr1 = high - low
        tr2 = high - close
        tr3 = low - close
        
        tr = np.maximum(tr1, np.maximum(tr2, tr3))
        atr = tr.rolling(period).mean()
        
        return atr
    
    def calculate_score(self, df):
        """计算综合评分"""
        scores = np.zeros(len(df))
        
        for name, func in self.factors.items():
            factor_score = func(df)
            scores += factor_score
        
        return scores
    
    def generate_signals(self, df):
        """生成信号"""
        df = df.copy()
        df['评分'] = self.calculate_score(df)
        
        # 评分>=2 买入，评分<=-2 卖出
        df['信号'] = np.where(df['评分'] >= 2, '买入',
                            np.where(df['评分'] <= -2, '卖出', '持有'))
        
        return df
```

---

## 案例4：风险管理实战

### 资金管理规则

```python
"""
资金管理规则实现
"""

class RiskManager:
    """风险管理器"""
    
    def __init__(self, total_capital, max_risk_per_trade=0.02, max_total_risk=0.06):
        """
        参数：
        - total_capital: 总资金
        - max_risk_per_trade: 单笔最大风险比例
        - max_total_risk: 总风险上限
        """
        self.total_capital = total_capital
        self.max_risk_per_trade = max_risk_per_trade
        self.max_total_risk = max_total_risk
    
    def calculate_position_size(self, entry_price, stop_loss_price, contract_size):
        """
        计算建议仓位
        
        参数：
        - entry_price: 开仓价格
        - stop_loss_price: 止损价格
        - contract_size: 合约单位
        
        返回：
        - 建议手数
        """
        # 单笔最大亏损金额
        max_loss = self.total_capital * self.max_risk_per_trade
        
        # 每手最大亏损
        loss_per_hand = abs(entry_price - stop_loss_price) * contract_size
        
        # 计算手数
        hands = max_loss / loss_per_hand
        
        # 取整数，保守一点
        hands = int(hands)
        
        return max(1, hands)  # 最少1手
    
    def check_total_risk(self, current_positions):
        """
        检查总风险是否超限
        
        参数：
        - current_positions: 当前持仓列表
        
        返回：
        - 是否允许新开仓
        """
        total_risk = 0
        
        for pos in current_positions:
            risk = abs(pos['entry_price'] - pos['stop_loss']) * pos['hands'] * pos['contract_size']
            total_risk += risk
        
        current_risk_ratio = total_risk / self.total_capital
        
        return current_risk_ratio < self.max_total_risk


# 使用示例
def example_usage():
    """使用示例"""
    rm = RiskManager(total_capital=100000)
    
    # 计算仓位
    entry_price = 3800
    stop_loss = 3700  # 100点止损
    contract_size = 10  # 螺纹钢
    
    hands = rm.calculate_position_size(entry_price, stop_loss, contract_size)
    print(f"建议开仓手数: {hands} 手")
    
    # 解释
    max_loss = 100000 * 0.02  # 2000元
    loss_per_hand = 100 * 10  # 1000元/手
    print(f"单笔最大亏损: {max_loss}元")
    print(f"每手可能亏损: {loss_per_hand}元")
    print(f"所以建议: {max_loss/loss_per_hand:.1f}手 → {hands}手")


if __name__ == '__main__':
    example_usage()
```

---

## 🎯 Try It Now

```
练习1：运行完整案例

下载案例1的完整代码，运行回测。

练习2：修改参数

尝试不同的均线周期、止损止盈参数，观察结果变化。

练习3：添加新策略

参考案例结构，实现你自己的策略想法。
```

---

**课程完成！** 返回 → [总结与展望](36-conclusion.html)