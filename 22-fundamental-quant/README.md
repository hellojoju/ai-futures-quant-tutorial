---
difficulty: "advanced"
estimated_time: "90分钟"
---

> 🔴 **高级** | ⏱ 90 分钟

**你将学会：** 理解基本面量化方法，学会获取和处理基本面数据，实现简单的供需模型。

# 基本面量化

## 什么是基本面量化？

```
基本面量化 = 把基本面因素转化为可量化的指标和模型

传统基本面分析：
- 读研报、看新闻
- 凭经验判断
- 主观性强

基本面量化：
- 收集数据
- 建立模型
- 客观判断
```

## 一、基本面因素

### 主要因素分类

| 类别 | 因素 | 影响方式 |
|------|------|----------|
| **供给** | 产量、库存、进口 | 供给增加→价格跌 |
| **需求** | 消费、出口、下游开工 | 需求增加→价格涨 |
| **成本** | 原料价格、运费、加工费 | 成本上升→价格涨 |
| **宏观** | 利率、汇率、政策 | 间接影响 |

### 各品种关键因素

```
螺纹钢：
- 供给：钢厂开工率、产量
- 需求：房地产开工、基建投资
- 库存：社会库存、钢厂库存

豆粕：
- 供给：美豆产量、进口量
- 需求：生猪存栏、饲料需求
- 库存：油厂库存

铜：
- 供给：智利产量、国内产量
- 需求：电力、家电、汽车
- 宏观：全球经济、美元走势
```

## 二、数据获取

### 免费数据源

| 数据类型 | 来源 | 获取方式 |
|----------|------|----------|
| **价格数据** | AkShare | Python库免费获取 |
| **库存数据** | 交易所官网 | 手动下载或爬虫 |
| **产量数据** | 统计局 | 定期发布 |
| **宏观数据** | 东方财富 | 网站获取 |

### 数据获取代码

```python
"""
基本面数据获取
文件：fundamental_data.py
"""

import akshare as ak
import pandas as pd

class FundamentalDataFetcher:
    """基本面数据获取"""
    
    def get_inventory_data(self, variety):
        """
        获取库存数据
        
        参数：
        - variety: 品种名称
        
        返回：
        - 库存数据DataFrame
        """
        # 不同品种使用不同接口
        try:
            if variety == '螺纹钢':
                # 社会库存
                df = ak.stock_rebar_social_inventory()
                return df
            elif variety == '铜':
                # 期货库存
                df = ak.get_shfe_inventory('cu')
                return df
            else:
                print(f"暂不支持 {variety} 库存数据")
                return None
        except Exception as e:
            print(f"获取数据失败: {e}")
            return None
    
    def get_supply_demand_data(self, variety):
        """
        获取供需数据
        
        注：部分数据需要付费或手动获取
        """
        # 这里提供框架，实际数据源需要自己找
        data = {
            'date': [],
            'production': [],  # 产量
            'consumption': [],  # 消费
            'inventory': []     # 库存
        }
        return pd.DataFrame(data)

# 使用示例
if __name__ == "__main__":
    fetcher = FundamentalDataFetcher()
    df = fetcher.get_inventory_data('螺纹钢')
    if df is not None:
        print(df.tail())
```

### 手动数据整理

```
很多基本面数据需要手动收集整理：

步骤1：找到数据来源
- 交易所官网每周库存数据
- 行业网站（我的钢铁网等）
- 研报中的数据

步骤2：整理到Excel
- 统一日期格式
- 统一单位
- 补充缺失数据

步骤3：导入Python使用
- 保存为CSV
- 用pandas读取
```

## 三、基本面模型

### 供需平衡模型

```python
"""
供需平衡模型
文件：supply_demand_model.py
"""

import pandas as pd
import numpy as np

class SupplyDemandModel:
    """供需平衡模型"""
    
    def __init__(self):
        self.data = None
    
    def load_data(self, filepath):
        """加载数据"""
        self.data = pd.read_csv(filepath)
        self.data['日期'] = pd.to_datetime(self.data['日期'])
        return self.data
    
    def calculate_balance(self):
        """计算供需平衡"""
        # 供需缺口 = 需求 - 供给
        self.data['供需缺口'] = self.data['消费'] - self.data['产量']
        
        # 缺口比例
        self.data['缺口比例'] = self.data['供需缺口'] / self.data['消费'] * 100
        
        return self.data
    
    def generate_signals(self, threshold=0.05):
        """
        生成交易信号
        
        参数：
        - threshold: 缺口比例阈值
        
        返回：
        - 信号DataFrame
        """
        signals = []
        
        for i in range(len(self.data)):
            gap_ratio = self.data['缺口比例'].iloc[i]
            
            if gap_ratio > threshold * 100:
                # 供给紧缺
                signals.append('买入')
            elif gap_ratio < -threshold * 100:
                # 供给过剩
                signals.append('卖出')
            else:
                signals.append('持有')
        
        self.data['信号'] = signals
        return self.data
    
    def analyze_effectiveness(self):
        """分析信号有效性"""
        # 计算未来N日收益率
        self.data['未来收益'] = self.data['收盘价'].pct_change(5).shift(-5)
        
        # 按信号分组
        buy_returns = self.data[self.data['信号'] == '买入']['未来收益']
        sell_returns = self.data[self.data['信号'] == '卖出']['未来收益']
        
        print("买入信号后平均收益:", buy_returns.mean() * 100, "%")
        print("卖出信号后平均收益:", sell_returns.mean() * 100, "%")

# 使用示例
if __name__ == "__main__":
    model = SupplyDemandModel()
    
    # 需要准备好数据文件
    # df = model.load_data('supply_demand_data.csv')
    # model.calculate_balance()
    # signals = model.generate_signals()
    # model.analyze_effectiveness()
```

### 库存周期模型

```python
"""
库存周期模型
"""

class InventoryCycleModel:
    """库存周期模型"""
    
    def __init__(self):
        self.data = None
    
    def load_data(self, price_data, inventory_data):
        """
        加载价格和库存数据
        
        参数：
        - price_data: 价格数据
        - inventory_data: 库存数据
        """
        # 合并数据
        self.data = pd.merge(price_data, inventory_data, on='日期', how='inner')
        return self.data
    
    def calculate_cycle(self, window=20):
        """
        计算库存周期
        
        参数：
        - window: 移动窗口
        """
        # 库存变化
        self.data['库存变化'] = self.data['库存'].diff()
        
        # 价格变化
        self.data['价格变化'] = self.data['收盘价'].diff()
        
        # 库存增速
        self.data['库存增速'] = self.data['库存'].pct_change()
        
        return self.data
    
    def identify_phase(self):
        """
        识别库存周期阶段
        
        四个阶段：
        1. 主动补库：库存↑ 价格↑
        2. 被动补库：库存↑ 价格↓
        3. 主动去库：库存↓ 价格↓
        4. 被动去库：库存↓ 价格↑
        """
        phases = []
        
        for i in range(len(self.data)):
            inv_change = self.data['库存变化'].iloc[i]
            price_change = self.data['价格变化'].iloc[i]
            
            if pd.isna(inv_change) or pd.isna(price_change):
                phases.append('未知')
            elif inv_change > 0 and price_change > 0:
                phases.append('主动补库')
            elif inv_change > 0 and price_change <= 0:
                phases.append('被动补库')
            elif inv_change <= 0 and price_change <= 0:
                phases.append('主动去库')
            else:
                phases.append('被动去库')
        
        self.data['周期阶段'] = phases
        return self.data
    
    def generate_signals(self):
        """根据周期阶段生成信号"""
        signal_map = {
            '被动去库': '买入',   # 需求好转，库存下降
            '主动补库': '持有',   # 需求旺盛
            '主动去库': '卖出',   # 需求下滑
            '被动补库': '卖出',   # 需求疲软
            '未知': '持有'
        }
        
        self.data['信号'] = self.data['周期阶段'].map(signal_map)
        return self.data

# 使用示例
if __name__ == "__main__":
    model = InventoryCycleModel()
    
    # 需要准备数据
    # model.load_data(price_df, inventory_df)
    # model.calculate_cycle()
    # model.identify_phase()
    # model.generate_signals()
```

## 四、基差分析

### 什么是基差？

```
基差 = 现货价格 - 期货价格

基差为正（现货 > 期货）：
- 市场供不应求
- 可能期货被低估

基差为负（现货 < 期货）：
- 市场供过于求
- 可能期货被高估
```

### 基差策略

```python
"""
基差分析
文件：basis_analysis.py
"""

class BasisAnalysis:
    """基差分析"""
    
    def __init__(self):
        self.data = None
    
    def calculate_basis(self, spot_price, futures_price):
        """
        计算基差
        
        参数：
        - spot_price: 现货价格
        - futures_price: 期货价格
        """
        self.data['基差'] = spot_price - futures_price
        self.data['基差率'] = self.data['基差'] / futures_price * 100
        return self.data
    
    def generate_signals(self, basis_threshold=0.02):
        """
        根据基差生成信号
        
        参数：
        - basis_threshold: 基差率阈值
        """
        signals = []
        
        for i in range(len(self.data)):
            basis_rate = self.data['基差率'].iloc[i]
            
            if basis_rate > basis_threshold * 100:
                # 基差过大，期货可能被低估
                signals.append('买入')
            elif basis_rate < -basis_threshold * 100:
                # 基差过小，期货可能被高估
                signals.append('卖出')
            else:
                signals.append('持有')
        
        self.data['信号'] = signals
        return self.data
```

## 五、用AI辅助基本面分析

### 让AI分析数据

```
请帮我分析以下基本面数据：

品种：螺纹钢
时间：2024年3月
供给数据：
- 钢厂开工率：78%
- 产量：XXX万吨
- 社会库存：XXX万吨

需求数据：
- 房地产开工面积：同比-15%
- 基建投资：同比+5%

请帮我：
1. 分析当前供需状况
2. 判断价格可能的方向
3. 建议交易策略
```

### 让AI推荐模型

```
我想构建一个螺纹钢基本面量化模型：

我有以下数据：
- 每周库存数据
- 每月产量数据
- 房地产开工数据

请帮我：
1. 设计一个简单的量化模型
2. 说明如何生成交易信号
3. 给出Python代码框架
```

## 🎯 Try It Now

### 练习 1：获取库存数据

```python
from fundamental_data import FundamentalDataFetcher

fetcher = FundamentalDataFetcher()
df = fetcher.get_inventory_data('螺纹钢')
print(df)
```

### 练习 2：理解供需模型

用自己的话向AI解释：

```
请解释供需平衡模型的逻辑：
1. 什么是供需缺口？
2. 供需缺口如何影响价格？
3. 如何用供需缺口生成交易信号？
```

### 练习 3：设计简单模型

```
请帮我设计一个简单的基本面量化模型：

品种：豆粕
可用数据：库存、进口量、生猪存栏

请给出：
1. 模型逻辑
2. 信号生成规则
3. Python代码框架
```

## 常见问题

### Q: 基本面数据很难获取怎么办？

**A: 可以从免费渠道开始。**

- 交易所官网的库存数据
- 统计局的宏观数据
- 行业公众号的公开数据

付费数据更全面，但新手可以先免费。

### Q: 基本面模型效果好吗？

**A: 取决于数据质量和模型设计。**

- 数据要准确、及时
- 模型逻辑要合理
- 要和价格走势有相关性

建议：先用历史数据回测验证。

### Q: 基本面和技术面怎么结合？

**A: 可以用基本面判断方向，技术面择时。**

- 基本面：判断大方向
- 技术面：选择入场时机
- 两者配合使用

## 下一章预告

你已经了解基本面量化了。下一章学习如何系统管理风险。

下一章，我们学习 **风险管理**：
- 仓位管理
- 止损策略
- 资金管理

继续 → [风险管理](23-risk-management.html)