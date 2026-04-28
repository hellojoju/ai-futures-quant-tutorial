---
difficulty: "advanced"
estimated_time: "120分钟"
---

> 🔴 **高级** | ⏱ 120 分钟

**你将学会：** 理解机器学习在量化中的应用，学会用AI预测价格方向，了解特征工程方法。

# 机器学习应用

## 机器学习是什么？

```
传统策略：
人设计规则 → 程序执行规则

机器学习策略：
程序从数据中学习规则 → 自动执行规则

例子：
传统：如果价格 > 均线，则买入（人定义的规则）
机器学习：根据历史数据，学习什么条件下买入更可能盈利
```

## 一、机器学习基础

### 机器学习类型

| 类型 | 说明 | 应用 |
|------|------|------|
| **监督学习** | 有标签的学习 | 价格预测（涨/跌） |
| **无监督学习** | 无标签的学习 | 市场状态分类 |
| **强化学习** | 通过奖励学习 | 交易策略优化 |

### 常用算法

```
分类问题（预测涨跌）：
- 逻辑回归
- 决策树
- 随机森林
- 支持向量机（SVM）
- 神经网络

回归问题（预测价格）：
- 线性回归
- 随机森林回归
- 神经网络回归
```

### Python机器学习库

```python
"""
常用机器学习库
"""

# 安装
# pip install scikit-learn
# pip install pandas numpy

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
```

## 二、预测价格方向

### 问题定义

```
目标：预测明日价格涨跌

特征（输入）：
- 今日收盘价
- 过去5日收益率
- 过去20日收益率
- 成交量变化
- 均线偏离度

标签（输出）：
- 1：明日上涨
- 0：明天下跌
```

### 数据准备

```python
"""
机器学习预测价格方向
文件：ml_prediction.py
"""

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report

class PriceDirectionPredictor:
    """价格方向预测器"""
    
    def __init__(self):
        self.model = None
        self.features = None
    
    def prepare_features(self, df):
        """
        准备特征
        
        参数：
        - df: 包含OHLCV的数据
        
        返回：
        - 特征DataFrame
        """
        features = pd.DataFrame()
        
        # 价格特征
        features['收益率_1日'] = df['收盘价'].pct_change(1)
        features['收益率_5日'] = df['收盘价'].pct_change(5)
        features['收益率_20日'] = df['收盘价'].pct_change(20)
        
        # 均线偏离
        features['MA5'] = df['收盘价'].rolling(5).mean()
        features['MA20'] = df['收盘价'].rolling(20).mean()
        features['偏离MA5'] = (df['收盘价'] - features['MA5']) / features['MA5']
        features['偏离MA20'] = (df['收盘价'] - features['MA20']) / features['MA20']
        
        # 波动率
        features['波动率_5日'] = df['收盘价'].pct_change().rolling(5).std()
        features['波动率_20日'] = df['收盘价'].pct_change().rolling(20).std()
        
        # 成交量
        features['成交量变化'] = df['成交量'].pct_change()
        features['成交量MA5'] = df['成交量'].rolling(5).mean()
        features['成交量比'] = df['成交量'] / features['成交量MA5']
        
        # 技术指标
        features['RSI'] = self._calculate_rsi(df['收盘价'], 14)
        
        # 布林带
        features['布林带上轨'] = features['MA20'] + 2 * df['收盘价'].rolling(20).std()
        features['布林带下轨'] = features['MA20'] - 2 * df['收盘价'].rolling(20).std()
        features['布林带位置'] = (df['收盘价'] - features['布林带下轨']) / (features['布林带上轨'] - features['布林带下轨'])
        
        return features
    
    def _calculate_rsi(self, prices, period=14):
        """计算RSI"""
        delta = prices.diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        return rsi
    
    def prepare_labels(self, df, forward_period=1):
        """
        准备标签
        
        参数：
        - df: 价格数据
        - forward_period: 预测未来几期
        
        返回：
        - 标签Series
        """
        # 未来收益率
        future_return = df['收盘价'].pct_change(forward_period).shift(-forward_period)
        
        # 标签：上涨为1，下跌为0
        labels = (future_return > 0).astype(int)
        
        return labels
    
    def train(self, df):
        """
        训练模型
        
        参数：
        - df: 包含OHLCV的数据
        """
        # 准备特征和标签
        features = self.prepare_features(df)
        labels = self.prepare_labels(df)
        
        # 去除NaN
        valid_idx = features.dropna().index.intersection(labels.dropna().index)
        X = features.loc[valid_idx]
        y = labels.loc[valid_idx]
        
        # 分割训练集和测试集
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, shuffle=False  # 时间序列不打乱
        )
        
        # 训练模型
        self.model = RandomForestClassifier(
            n_estimators=100,
            max_depth=5,
            random_state=42
        )
        self.model.fit(X_train, y_train)
        
        # 评估
        y_pred = self.model.predict(X_test)
        accuracy = accuracy_score(y_test, y_pred)
        
        print(f"模型准确率: {accuracy:.2%}")
        print("\n分类报告:")
        print(classification_report(y_test, y_pred))
        
        self.features = features.columns.tolist()
        
        return accuracy
    
    def predict(self, df):
        """
        预测
        
        参数：
        - df: 最新数据
        
        返回：
        - 预测结果
        """
        if self.model is None:
            raise ValueError("模型未训练")
        
        features = self.prepare_features(df)
        latest = features.iloc[[-1]]
        
        prediction = self.model.predict(latest)[0]
        probability = self.model.predict_proba(latest)[0]
        
        return {
            '预测方向': '上涨' if prediction == 1 else '下跌',
            '上涨概率': probability[1],
            '下跌概率': probability[0]
        }

# 使用示例
if __name__ == "__main__":
    import akshare as ak
    
    # 获取数据
    df = ak.futures_main_sina(symbol="RB0")
    df.columns = ['日期', '开盘价', '最高价', '最低价', '收盘价', '成交量', '持仓量']
    
    # 训练模型
    predictor = PriceDirectionPredictor()
    predictor.train(df)
    
    # 预测
    result = predictor.predict(df)
    print(f"\n预测结果: {result}")
```

## 三、特征工程

### 什么是特征工程？

```
特征工程 = 把原始数据转换为更有信息量的特征

好的特征可以让模型更容易学习规律
```

### 常用特征类型

| 类型 | 示例 | 说明 |
|------|------|------|
| **价格特征** | 收益率、均线偏离 | 基于价格计算 |
| **成交量特征** | 成交量变化、量价关系 | 基于成交量计算 |
| **技术指标** | RSI、MACD、布林带 | 技术分析指标 |
| **统计特征** | 波动率、偏度、峰度 | 统计指标 |
| **时间特征** | 星期几、月份 | 时间相关信息 |

### 特征选择

```python
"""
特征选择
"""

from sklearn.feature_selection import SelectKBest, f_classif

def select_features(X, y, k=10):
    """
    选择最重要的k个特征
    
    参数：
    - X: 特征
    - y: 标签
    - k: 选择数量
    
    返回：
    - 选择的特征索引
    """
    selector = SelectKBest(score_func=f_classif, k=k)
    selector.fit(X, y)
    
    # 获取得分
    scores = pd.DataFrame({
        '特征': X.columns,
        '得分': selector.scores_
    }).sort_values('得分', ascending=False)
    
    print("特征重要性排名:")
    print(scores)
    
    return selector.get_support(indices=True)
```

## 四、模型评估

### 评估指标

```python
"""
模型评估
"""

from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
from sklearn.metrics import confusion_matrix, classification_report

def evaluate_model(y_true, y_pred):
    """
    评估模型
    
    参数：
    - y_true: 真实标签
    - y_pred: 预测标签
    """
    print("=" * 50)
    print("模型评估结果")
    print("=" * 50)
    
    # 准确率
    print(f"准确率: {accuracy_score(y_true, y_pred):.2%}")
    
    # 精确率（预测上涨时实际上涨的比例）
    print(f"精确率: {precision_score(y_true, y_pred):.2%}")
    
    # 召回率（实际上涨时被预测上涨的比例）
    print(f"召回率: {recall_score(y_true, y_pred):.2%}")
    
    # F1分数
    print(f"F1分数: {f1_score(y_true, y_pred):.2%}")
    
    # 混淆矩阵
    print("\n混淆矩阵:")
    print(confusion_matrix(y_true, y_pred))
    
    # 分类报告
    print("\n分类报告:")
    print(classification_report(y_true, y_pred))
```

### 过拟合检测

```python
def check_overfitting(model, X_train, y_train, X_test, y_test):
    """
    检查过拟合
    
    过拟合表现：训练集准确率高，测试集准确率低
    """
    train_score = model.score(X_train, y_train)
    test_score = model.score(X_test, y_test)
    
    print(f"训练集准确率: {train_score:.2%}")
    print(f"测试集准确率: {test_score:.2%}")
    
    if train_score - test_score > 0.1:
        print("\n⚠️ 可能存在过拟合")
        print("建议：减少特征数量、正则化、增加数据量")
    elif train_score > 0.7 and test_score > 0.55:
        print("\n✅ 模型表现良好")
    else:
        print("\n⚠️ 模型表现不佳，可能需要改进特征")
```

## 五、机器学习策略

### 生成交易信号

```python
class MLStrategy:
    """机器学习策略"""
    
    def __init__(self, predictor, confidence_threshold=0.6):
        """
        参数：
        - predictor: 预测器
        - confidence_threshold: 信心阈值
        """
        self.predictor = predictor
        self.confidence_threshold = confidence_threshold
    
    def generate_signal(self, df):
        """
        生成交易信号
        
        参数：
        - df: 最新数据
        
        返回：
        - 信号
        """
        result = self.predictor.predict(df)
        
        # 根据概率生成信号
        if result['上涨概率'] > self.confidence_threshold:
            return '买入'
        elif result['下跌概率'] > self.confidence_threshold:
            return '卖出'
        else:
            return '持有'
```

### 策略回测

```python
def backtest_ml_strategy(df, predictor, initial_capital=100000):
    """
    回测机器学习策略
    
    参数：
    - df: 历史数据
    - predictor: 预测器
    - initial_capital: 初始资金
    """
    capital = initial_capital
    position = 0
    trades = []
    
    # 需要足够的历史数据
    start_idx = 50
    
    for i in range(start_idx, len(df) - 1):
        current_data = df.iloc[:i+1]
        current_price = df['收盘价'].iloc[i]
        next_price = df['收盘价'].iloc[i+1]
        
        # 预测
        try:
            prediction = predictor.predict(current_data)
            
            # 买入信号
            if prediction['预测方向'] == '上涨' and position == 0:
                position = 1
                entry_price = current_price
            
            # 卖出信号
            elif prediction['预测方向'] == '下跌' and position == 1:
                profit = (current_price - entry_price) * 10
                capital += profit
                trades.append(profit)
                position = 0
        
        except:
            continue
    
    # 最后平仓
    if position == 1:
        final_price = df['收盘价'].iloc[-1]
        profit = (final_price - entry_price) * 10
        capital += profit
        trades.append(profit)
    
    print(f"初始资金: {initial_capital}")
    print(f"最终资金: {capital:.2f}")
    print(f"收益率: {(capital - initial_capital) / initial_capital * 100:.2f}%")
    print(f"交易次数: {len(trades)}")
    
    if len(trades) > 0:
        win_trades = [t for t in trades if t > 0]
        print(f"胜率: {len(win_trades) / len(trades) * 100:.2f}%")
    
    return capital, trades
```

## 六、注意事项

### 机器学习的陷阱

```
陷阱1：过拟合
- 模型在历史数据表现很好，实盘很差
- 原因：模型记住了历史数据的噪音

陷阱2：数据泄露
- 用了当时不可能知道的信息
- 如用"未来"的数据预测"现在"

陷阱3：幸存者偏差
- 只测试成功的品种
- 忽略了失败的品种

陷阱4：忽略交易成本
- 频繁交易，手续费吃掉利润
- 机器学习策略往往交易频率高
```

### 避免陷阱的方法

```
方法1：简单模型优先
- 先用简单模型（逻辑回归、决策树）
- 效果好再尝试复杂模型

方法2：样本外测试
- 训练集：优化模型
- 测试集：验证效果
- 实盘前：小资金测试

方法3：交叉验证
- 多次分割数据验证
- 确保模型稳定

方法4：考虑交易成本
- 回测时加入手续费
- 控制交易频率
```

## 🎯 Try It Now

### 练习 1：训练简单模型

```python
from ml_prediction import PriceDirectionPredictor
import akshare as ak

# 获取数据
df = ak.futures_main_sina(symbol="RB0")
df.columns = ['日期', '开盘价', '最高价', '最低价', '收盘价', '成交量', '持仓量']

# 训练
predictor = PriceDirectionPredictor()
predictor.train(df)

# 预测
result = predictor.predict(df)
print(result)
```

### 练习 2：理解特征重要性

```
请向AI解释：

1. 什么是特征工程？
2. 为什么特征工程重要？
3. 常用的特征有哪些？
```

### 练习 3：用AI优化模型

```
我的机器学习模型预测准确率只有52%，请帮我分析：

1. 可能的原因是什么？
2. 如何改进？
3. 应该增加哪些特征？
```

## 常见问题

### Q: 机器学习模型准确率多少算好？

**A: 55%以上就算不错。**

- 50%是随机水平
- 55%以上有实用价值
- 60%以上非常好

不要追求过高准确率，可能过拟合。

### Q: 我不懂机器学习怎么办？

**A: 可以让AI帮你。**

- 让AI解释概念
- 让AI写代码
- 让AI解释结果

### Q: 机器学习策略一定比传统策略好吗？

**A: 不一定。**

- 机器学习需要大量数据
- 需要不断维护更新
- 可能过拟合

建议：先掌握传统策略，再学习机器学习。

## 下一章预告

你已经了解机器学习应用了。下一章学习如何实现自动化交易系统。

下一章，我们学习 **自动化交易系统**：
- 系统架构设计
- 数据流水线
- 信号生成与执行

继续 → [自动化交易系统](25-auto-trading-system.html)