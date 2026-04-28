---
difficulty: "beginner"
estimated_time: "25分钟"
---

> 🟢 **初级** | ⏱ 25 分钟

**Python库参考** — 期货量化交易常用Python库的速查指南。

# Python库参考

## 数据获取库

### AkShare

```
AkShare - 开源财经数据接口

安装：
pip install akshare

特点：
- 免费
- 数据源丰富
- 中文文档
- 维护活跃

常用功能：
```python
import akshare as ak

# 获取期货历史数据
df = ak.futures_sina_sse_daily(symbol="螺纹钢")

# 获取实时行情
realtime = ak.futures_zh_spot()

# 获取合约信息
contracts = ak.futures_contract_detail()
```

文档：https://akshare.akfamily.xyz
```

### Tushare

```
Tushare - 金融数据接口

安装：
pip install tushare

特点：
- 需注册获取token
- 数据质量高
- 有积分限制
- 专业数据多

使用：
```python
import tushare as ts

# 设置token
ts.set_token('your_token')

# 获取期货数据
pro = ts.pro_api()
df = pro.fut_daily(ts_code='rb2101.SHF')
```

网站：https://tushare.pro
```

## 数据处理库

### Pandas

```
Pandas - 数据分析核心库

安装：
pip install pandas

期货量化中的常见用法：

1. 读取数据
```python
import pandas as pd

df = pd.read_csv('data.csv')
df['日期'] = pd.to_datetime(df['日期'])
df.set_index('日期', inplace=True)
```

2. 计算指标
```python
# 移动平均
df['MA5'] = df['收盘价'].rolling(5).mean()
df['MA20'] = df['收盘价'].rolling(20).mean()

# 波动率
df['波动率'] = df['收盘价'].rolling(20).std()

# 收益率
df['收益率'] = df['收盘价'].pct_change()
```

3. 数据筛选
```python
# 筛选日期范围
df_subset = df.loc['2023-01-01':'2023-12-31']

# 筛选条件
df_filtered = df[df['收盘价'] > df['MA20']]
```

4. 数据聚合
```python
# 按月汇总
monthly = df.resample('M').agg({
    '开盘价': 'first',
    '收盘价': 'last',
    '最高价': 'max',
    '最低价': 'min',
    '成交量': 'sum'
})
```
```

### NumPy

```
NumPy - 数值计算基础

安装：
pip install numpy

常见用法：

```python
import numpy as np

# 数组操作
prices = np.array([3800, 3810, 3820])

# 统计计算
mean_price = np.mean(prices)
std_price = np.std(prices)

# 数学运算
log_prices = np.log(prices)
diff_prices = np.diff(prices)

# 条件判断
signals = np.where(prices > 3805, 1, 0)
```
```

## 技术分析库

### TA-Lib

```
TA-Lib - 技术指标库

安装（需要先安装C版本）：
# macOS/Linux
brew install ta-lib  # macOS
pip install TA-Lib

常见指标：

```python
import talib

# 移动平均
sma = talib.SMA(close_prices, timeperiod=20)
ema = talib.EMA(close_prices, timeperiod=20)

# RSI
rsi = talib.RSI(close_prices, timeperiod=14)

# MACD
macd, signal, hist = talib.MACD(close_prices)

# 布林带
upper, middle, lower = talib.BBANDS(close_prices)

# ATR（波动率）
atr = talib.ATR(high, low, close, timeperiod=14)

# 均线交叉判断
cross_above = np.where((sma5 > sma20) & (sma5.shift(1) <= sma20.shift(1)), 1, 0)
```

指标列表：150+ 技术指标
```

## 回测框架

### Backtrader

```
Backtrader - 专业回测框架

安装：
pip install backtrader

特点：
- 完整的回测系统
- 支持多种数据源
- 内置策略框架
- 可视化分析

基本结构：

```python
import backtrader as bt

class MyStrategy(bt.Strategy):
    def __init__(self):
        self.sma = bt.indicators.SMA(self.data.close, period=20)
    
    def next(self):
        if self.data.close > self.sma:
            self.buy()
        elif self.data.close < self.sma:
            self.sell()

# 创建回测引擎
cerebro = bt.Cerebro()
cerebro.addstrategy(MyStrategy)
cerebro.adddata(data)
cerebro.run()
cerebro.plot()
```

文档：https://www.backtrader.com
```

### 简单自建回测

```
自己写简单回测：

```python
def simple_backtest(df, initial_capital=100000):
    """
    简单回测函数
    
    参数：
    - df: 包含信号的数据
    - initial_capital: 初始资金
    
    返回：
    - 收益率、最大回撤等
    """
    capital = initial_capital
    position = 0
    trades = []
    
    for i in range(len(df)):
        signal = df['信号'].iloc[i]
        price = df['收盘价'].iloc[i]
        
        # 买入
        if signal == '买入' and position == 0:
            position = 1
            entry_price = price
            trades.append({'type': 'buy', 'price': price, 'date': df.index[i]})
        
        # 卖出
        elif signal == '卖出' and position == 1:
            profit = price - entry_price
            capital += profit * 10  # 10吨/手
            position = 0
            trades.append({'type': 'sell', 'price': price, 'profit': profit})
    
    # 计算指标
    total_return = (capital - initial_capital) / initial_capital * 100
    
    return {
        '总收益': capital - initial_capital,
        '收益率': total_return,
        '交易次数': len(trades) // 2
    }
```
```

## 可视化库

### Matplotlib

```
Matplotlib - 基础绘图库

安装：
pip install matplotlib

常用图表：

```python
import matplotlib.pyplot as plt

# 价格走势
plt.figure(figsize=(12, 6))
plt.plot(df['收盘价'])
plt.title('价格走势')
plt.show()

# 多图组合
fig, axes = plt.subplots(2, 1)

axes[0].plot(df['收盘价'])
axes[0].set_title('价格')

axes[1].bar(df.index, df['成交量'])
axes[1].set_title('成交量')

plt.tight_layout()
plt.show()
```
```

### Plotly

```
Plotly - 交互式图表

安装：
pip install plotly

特点：
- 交互式
- 美观
- 适合网页展示

```python
import plotly.graph_objects as go

# K线图
fig = go.Figure(data=[go.Candlestick(
    x=df.index,
    open=df['开盘价'],
    high=df['最高价'],
    low=df['最低价'],
    close=df['收盘价']
)])

fig.show()
```
```

## 机器学习库

### Scikit-learn

```
Scikit-learn - 机器学习基础库

安装：
pip install scikit-learn

期货量化应用：

```python
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score

# 准备数据
features = ['MA5', 'MA20', 'RSI', '成交量']
X = df[features]
y = df['涨跌方向']  # 1涨 0跌

# 分割数据
X_train, X_test, y_train, y_test = train_test_split(X, y)

# 训练模型
model = RandomForestClassifier()
model.fit(X_train, y_train)

# 预测
predictions = model.predict(X_test)
accuracy = accuracy_score(y_test, predictions)
```
```

## 其他实用库

### Schedule

```
Schedule - 任务调度

安装：
pip install schedule

用途：定时执行交易任务

```python
import schedule
import time

def check_signals():
    """检查交易信号"""
    # 你的逻辑
    pass

def daily_report():
    """生成每日报告"""
    pass

# 每天9点检查
schedule.every().day.at("09:00").do(check_signals)

# 每天15:30生成报告
schedule.every().day.at("15:30").do(daily_report)

while True:
    schedule.run_pending()
    time.sleep(60)
```
```

### Requests

```
Requests - HTTP请求库

安装：
pip install requests

用途：获取网页数据、API调用

```python
import requests

# 获取网页数据
response = requests.get('https://api.example.com/data')
data = response.json()

# POST请求
response = requests.post('https://api.example.com/trade', 
                         json={'symbol': 'rb', 'action': 'buy'})
```
```

## 安装建议

```
推荐安装顺序：

1. 基础环境
pip install pandas numpy matplotlib

2. 数据获取
pip install akshare tushare

3. 技术分析
pip install TA-Lib  # 需要先安装C库

4. 回测框架
pip install backtrader

5. 机器学习（可选）
pip install scikit-learn

6. 其他工具
pip install schedule requests plotly

一次性安装：
pip install pandas numpy matplotlib akshare backtrader scikit-learn schedule requests plotly
```

## 版本兼容

```
推荐版本组合：

Python: 3.8 - 3.11

pandas: >= 1.5
numpy: >= 1.21
matplotlib: >= 3.5
backtrader: >= 1.9

检查版本：
pip list | grep pandas
python -c "import pandas; print(pandas.__version__)"
```

## 🎯 Try It Now

```
练习1：安装核心库

运行安装命令，确保所有库可用。

练习2：测试AkShare

用AkShare获取螺纹钢的历史数据。

练习3：计算技术指标

用TA-Lib或Pandas计算均线和RSI。
```

---

**下一步** → [实战案例](appendix-cases.html)