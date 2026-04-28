---
difficulty: "intermediate"
estimated_time: "70分钟"
---

> 🟡 **中级** | ⏱ 70 分钟

**你将学会：** 实现Python自动化脚本，自动获取数据、生成信号、发送提醒。

# Python自动化

## 自动化的价值

```
手动操作的问题：

1. 每天重复工作
   - 下载行情数据
   - 运行策略代码
   - 查看信号结果

2. 容易遗漏
   - 忘记运行
   - 忘记查看结果

3. 不够及时
   - 可能错过最佳时机

自动化的好处：

1. 省时省力
   - 定时自动运行
   - 无需人工干预

2. 不会遗漏
   - 程序自动执行
   - 准确可靠

3. 及时响应
   - 信号及时通知
   - 把握交易时机
```

## 一、自动获取数据

### 定时下载数据

```python
"""
自动数据更新
文件：auto_data.py
"""

import akshare as ak
import pandas as pd
import os
from datetime import datetime, timedelta

class AutoDataUpdater:
    """自动数据更新器"""
    
    def __init__(self, data_dir='data'):
        self.data_dir = data_dir
        os.makedirs(data_dir, exist_ok=True)
    
    def update_data(self, symbol, force_update=False):
        """
        更新单个品种数据
        
        参数：
        - symbol: 品种代码
        - force_update: 是否强制更新全部数据
        """
        file_path = os.path.join(self.data_dir, f'{symbol}.csv')
        
        # 检查是否有本地数据
        if os.path.exists(file_path) and not force_update:
            df_local = pd.read_csv(file_path)
            df_local['日期'] = pd.to_datetime(df_local['日期'])
            last_date = df_local['日期'].max()
            
            # 只更新最新数据
            df_new = self._fetch_new_data(symbol, last_date)
            
            if len(df_new) > 0:
                df = pd.concat([df_local, df_new], ignore_index=True)
                df = df.drop_duplicates(subset=['日期'])
                print(f"{symbol}: 更新 {len(df_new)} 条新数据")
            else:
                print(f"{symbol}: 无新数据")
                return df_local
        else:
            # 下载全部数据
            df = self._fetch_all_data(symbol)
            print(f"{symbol}: 下载 {len(df)} 条数据")
        
        # 保存
        df.to_csv(file_path, index=False)
        return df
    
    def _fetch_all_data(self, symbol):
        """下载全部数据"""
        df = ak.futures_main_sina(symbol=symbol)
        df.columns = ['日期', '开盘价', '最高价', '最低价', '收盘价', '成交量', '持仓量']
        df['日期'] = pd.to_datetime(df['日期'])
        df = df.sort_values('日期')
        return df
    
    def _fetch_new_data(self, symbol, last_date):
        """获取新数据"""
        df = self._fetch_all_data(symbol)
        df = df[df['日期'] > last_date]
        return df
    
    def update_all(self, symbols):
        """更新所有品种数据"""
        for symbol in symbols:
            try:
                self.update_data(symbol)
            except Exception as e:
                print(f"{symbol} 更新失败: {e}")

# 使用示例
if __name__ == "__main__":
    updater = AutoDataUpdater()
    symbols = ['RB0', 'M0', 'AU0']
    updater.update_all(symbols)
```

## 二、自动生成信号

### 每日信号生成

```python
"""
每日信号自动生成
文件：auto_signal.py
"""

import pandas as pd
from datetime import datetime

class AutoSignalGenerator:
    """自动信号生成器"""
    
    def __init__(self, data_dir='data'):
        self.data_dir = data_dir
    
    def generate_daily_signals(self, symbols, strategy_params):
        """
        生成每日信号
        
        参数：
        - symbols: 品种列表
        - strategy_params: 策略参数
        
        返回：
        - 信号字典
        """
        signals = {}
        
        for symbol in symbols:
            # 加载数据
            file_path = f'{self.data_dir}/{symbol}.csv'
            df = pd.read_csv(file_path)
            df['日期'] = pd.to_datetime(df['日期'])
            
            # 计算均线
            df['MA'] = df['收盘价'].rolling(window=strategy_params['ma_window']).mean()
            
            # 获取最新信号
            latest = df.iloc[-1]
            prev = df.iloc[-2]
            
            # 判断信号
            signal = '持有'
            
            # 买入信号：昨日收盘价上穿均线
            if prev['收盘价'] <= prev['MA'] and latest['收盘价'] > latest['MA']:
                signal = '买入'
            
            # 卖出信号：昨日收盘价下穿均线
            elif prev['收盘价'] >= prev['MA'] and latest['收盘价'] < latest['MA']:
                signal = '卖出'
            
            signals[symbol] = {
                '日期': latest['日期'].strftime('%Y-%m-%d'),
                '收盘价': latest['收盘价'],
                '均线': latest['MA'],
                '信号': signal
            }
        
        return signals
    
    def format_signals(self, signals):
        """格式化信号输出"""
        output = []
        output.append("=" * 60)
        output.append(f"每日交易信号 - {datetime.now().strftime('%Y-%m-%d')}")
        output.append("=" * 60)
        
        for symbol, info in signals.items():
            output.append(f"\n【{symbol}】")
            output.append(f"  日期: {info['日期']}")
            output.append(f"  收盘价: {info['收盘价']:.2f}")
            output.append(f"  均线: {info['均线']:.2f}")
            
            if info['信号'] == '买入':
                output.append(f"  信号: ✅ 买入")
            elif info['信号'] == '卖出':
                output.append(f"  信号: ❌ 卖出")
            else:
                output.append(f"  信号: ⏸️ 持有")
        
        output.append("\n" + "=" * 60)
        
        return "\n".join(output)

# 使用示例
if __name__ == "__main__":
    generator = AutoSignalGenerator()
    
    symbols = ['RB0', 'M0', 'AU0']
    params = {'ma_window': 20}
    
    signals = generator.generate_daily_signals(symbols, params)
    print(generator.format_signals(signals))
```

## 三、自动发送提醒

### 微信提醒（企业微信机器人）

```python
"""
微信提醒（企业微信机器人）
文件：notification.py
"""

import requests

class WeChatNotifier:
    """企业微信通知器"""
    
    def __init__(self, webhook_url):
        """
        参数：
        - webhook_url: 企业微信机器人webhook地址
        """
        self.webhook_url = webhook_url
    
    def send_message(self, content):
        """
        发送消息
        
        参数：
        - content: 消息内容
        """
        data = {
            "msgtype": "text",
            "text": {
                "content": content
            }
        }
        
        response = requests.post(self.webhook_url, json=data)
        return response.json()
    
    def send_signal_alert(self, signals):
        """发送信号提醒"""
        content = "【期货交易信号提醒】\n\n"
        
        for symbol, info in signals.items():
            if info['信号'] in ['买入', '卖出']:
                content += f"{symbol}: {info['信号']}\n"
                content += f"  价格: {info['收盘价']:.2f}\n\n"
        
        if content != "【期货交易信号提醒】\n\n":
            return self.send_message(content)
        else:
            return {"message": "无重要信号"}

# 使用说明
"""
如何获取企业微信机器人webhook：

1. 打开企业微信APP
2. 进入群聊
3. 点击群设置 → 群机器人 → 添加机器人
4. 复制webhook地址

注意：需要先创建企业微信账号和群聊
"""
```

### 邮件提醒

```python
"""
邮件提醒
文件：email_notification.py
"""

import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

class EmailNotifier:
    """邮件通知器"""
    
    def __init__(self, smtp_server, smtp_port, sender_email, sender_password, receiver_email):
        """
        参数：
        - smtp_server: SMTP服务器地址
        - smtp_port: SMTP端口
        - sender_email: 发件人邮箱
        - sender_password: 发件人密码/授权码
        - receiver_email: 收件人邮箱
        """
        self.smtp_server = smtp_server
        self.smtp_port = smtp_port
        self.sender_email = sender_email
        self.sender_password = sender_password
        self.receiver_email = receiver_email
    
    def send_email(self, subject, content):
        """发送邮件"""
        msg = MIMEMultipart()
        msg['From'] = self.sender_email
        msg['To'] = self.receiver_email
        msg['Subject'] = subject
        
        msg.attach(MIMEText(content, 'plain', 'utf-8'))
        
        try:
            server = smtplib.SMTP(self.smtp_server, self.smtp_port)
            server.starttls()
            server.login(self.sender_email, self.sender_password)
            server.sendmail(self.sender_email, self.receiver_email, msg.as_string())
            server.quit()
            return {"status": "success", "message": "邮件发送成功"}
        except Exception as e:
            return {"status": "error", "message": str(e)}

# 使用示例（以QQ邮箱为例）
"""
QQ邮箱设置：
1. 开启SMTP服务：设置 → 账户 → POP3/IMAP/SMTP → 开启
2. 获取授权码：用于代替密码
3. SMTP服务器：smtp.qq.com
4. 端口：465 或 587

notifier = EmailNotifier(
    smtp_server='smtp.qq.com',
    smtp_port=587,
    sender_email='your_email@qq.com',
    sender_password='授权码',
    receiver_email='target@email.com'
)

notifier.send_email("期货信号提醒", "信号内容")
"""
```

### 本地文件提醒

```python
"""
本地文件提醒
文件：file_notification.py
"""

import os
from datetime import datetime

class FileNotifier:
    """文件通知器（最简单的方式）"""
    
    def __init__(self, output_dir='signals'):
        self.output_dir = output_dir
        os.makedirs(output_dir, exist_ok=True)
    
    def save_signals(self, signals, filename=None):
        """保存信号到文件"""
        if filename is None:
            filename = f"signals_{datetime.now().strftime('%Y%m%d')}.txt"
        
        filepath = os.path.join(self.output_dir, filename)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(f"生成时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
            f.write("=" * 60 + "\n\n")
            
            for symbol, info in signals.items():
                f.write(f"【{symbol}】\n")
                f.write(f"  日期: {info['日期']}\n")
                f.write(f"  收盘价: {info['收盘价']:.2f}\n")
                f.write(f"  均线: {info['均线']:.2f}\n")
                f.write(f"  信号: {info['信号']}\n\n")
        
        print(f"信号已保存到: {filepath}")
        return filepath

# 使用示例
if __name__ == "__main__":
    notifier = FileNotifier()
    
    signals = {
        'RB0': {'日期': '2024-01-15', '收盘价': 3800, '均线': 3790, '信号': '买入'},
        'M0': {'日期': '2024-01-15', '收盘价': 3200, '均线': 3250, '信号': '卖出'}
    }
    
    notifier.save_signals(signals)
```

## 四、定时任务

### 使用schedule库

```python
"""
定时任务（使用schedule库）
文件：scheduler.py

安装：pip install schedule
"""

import schedule
import time
from datetime import datetime
from auto_data import AutoDataUpdater
from auto_signal import AutoSignalGenerator
from file_notification import FileNotifier

class TradingScheduler:
    """交易定时任务"""
    
    def __init__(self, symbols, strategy_params):
        self.symbols = symbols
        self.strategy_params = strategy_params
        self.data_updater = AutoDataUpdater()
        self.signal_generator = AutoSignalGenerator()
        self.notifier = FileNotifier()
    
    def daily_task(self):
        """每日任务"""
        print(f"\n开始每日任务: {datetime.now()}")
        
        # 1. 更新数据
        print("更新数据...")
        self.data_updater.update_all(self.symbols)
        
        # 2. 生成信号
        print("生成信号...")
        signals = self.signal_generator.generate_daily_signals(
            self.symbols, 
            self.strategy_params
        )
        
        # 3. 保存信号
        print("保存信号...")
        self.signal_generator.format_signals(signals)
        self.notifier.save_signals(signals)
        
        print("每日任务完成\n")
    
    def start(self, run_time='09:00'):
        """启动定时任务"""
        # 设置定时
        schedule.every().day.at(run_time).do(self.daily_task)
        
        print(f"定时任务已启动，每天 {run_time} 执行")
        print("按 Ctrl+C 停止")
        
        # 运行循环
        while True:
            schedule.run_pending()
            time.sleep(60)  # 每分钟检查一次

# 使用示例
if __name__ == "__main__":
    symbols = ['RB0', 'M0', 'AU0']
    params = {'ma_window': 20}
    
    scheduler = TradingScheduler(symbols, params)
    
    # 每天早上8:30执行
    scheduler.start('08:30')
```

### 使用系统定时任务

```
Windows 任务计划程序：

1. 打开"任务计划程序"
2. 创建基本任务
3. 设置触发器：每天
4. 设置操作：启动程序
   - 程序：python
   - 参数：D:\path\to\auto_signal.py
5. 完成

Linux/Mac crontab：

# 编辑定时任务
crontab -e

# 添加一行（每天8:30执行）
30 8 * * * cd /path/to/project && python auto_signal.py >> logs/signal.log 2>&1

# 查看定时任务
crontab -l
```

## 五、完整自动化脚本

```python
"""
完整自动化脚本
文件：auto_trading.py

功能：
1. 自动更新数据
2. 自动生成信号
3. 自动发送提醒
4. 记录运行日志
"""

import os
import logging
from datetime import datetime
from auto_data import AutoDataUpdater
from auto_signal import AutoSignalGenerator
from file_notification import FileNotifier

# 配置
SYMBOLS = ['RB0', 'M0', 'AU0']
STRATEGY_PARAMS = {'ma_window': 20}
LOG_DIR = 'logs'

# 配置日志
os.makedirs(LOG_DIR, exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(f'{LOG_DIR}/auto_trading.log'),
        logging.StreamHandler()
    ]
)

logger = logging.getLogger(__name__)

def main():
    """主函数"""
    logger.info("=" * 60)
    logger.info("开始执行自动化任务")
    logger.info("=" * 60)
    
    try:
        # 1. 更新数据
        logger.info("步骤1: 更新数据")
        updater = AutoDataUpdater()
        updater.update_all(SYMBOLS)
        
        # 2. 生成信号
        logger.info("步骤2: 生成信号")
        generator = AutoSignalGenerator()
        signals = generator.generate_daily_signals(SYMBOLS, STRATEGY_PARAMS)
        
        # 3. 保存信号
        logger.info("步骤3: 保存信号")
        notifier = FileNotifier()
        filepath = notifier.save_signals(signals)
        
        # 4. 打印结果
        logger.info("\n信号结果:")
        for symbol, info in signals.items():
            logger.info(f"  {symbol}: {info['信号']}")
        
        logger.info(f"\n信号文件: {filepath}")
        logger.info("任务完成")
        
    except Exception as e:
        logger.error(f"任务执行失败: {e}")
        raise

if __name__ == "__main__":
    main()
```

## 🎯 Try It Now

### 练习 1：运行数据更新

```python
from auto_data import AutoDataUpdater

updater = AutoDataUpdater()
updater.update_all(['RB0', 'M0'])
```

### 练习 2：生成每日信号

```python
from auto_signal import AutoSignalGenerator

generator = AutoSignalGenerator()
signals = generator.generate_daily_signals(['RB0'], {'ma_window': 20})
print(generator.format_signals(signals))
```

### 练习 3：设置定时任务

```python
from scheduler import TradingScheduler

scheduler = TradingScheduler(['RB0', 'M0'], {'ma_window': 20})
# 手动执行一次测试
scheduler.daily_task()
# 或启动定时（会一直运行）
# scheduler.start('08:30')
```

## 常见问题

### Q: 自动化程序需要一直运行吗？

**A: 取决于定时方式。**

- 用schedule库：需要程序一直运行
- 用系统定时任务：不需要，到时间自动执行

建议：使用系统定时任务更稳定。

### Q: 自动化会出错吗？

**A: 可能会，需要处理异常。**

常见问题：
- 网络问题（数据获取失败）
- 数据格式变化
- 文件权限问题

解决：在代码中加入try-except，记录日志。

### Q: 如何确保信号及时发送？

**A: 多种方式备份。**

- 文件保存（最可靠）
- 邮件提醒
- 微信提醒（企业微信）

建议：至少使用两种方式。

## 阶段二完成

恭喜你完成了**实践篇**的全部学习！

你已经掌握了：
- 策略实现（均线、布林带）
- 回测系统
- 参数优化
- 实盘执行
- 结果反馈
- 多品种组合
- Python自动化

下一步，进入**进阶篇**，学习更高级的内容：
- 基本面量化
- 风险管理
- 机器学习应用

继续 → [基本面量化](22-fundamental-quant.html)