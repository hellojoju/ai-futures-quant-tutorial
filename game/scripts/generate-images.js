/**
 * 使用火山引擎豆包 Seedream 5.0 模型生成游戏图片
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const API_KEY = 'cc8b2d3b-0705-4821-b768-bc9788cb2145';
const API_URL = 'https://ark.cn-beijing.volces.com/api/v3/images/generations';

// 图片保存目录
const ASSETS_DIR = path.join(__dirname, '../public/assets');

// 确保目录存在
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// 图片资产定义
const assets = [
  // 场景背景 1920x1080
  { name: 'scene_desk_apprentice', category: 'scenes', prompt: '等距视角的现代开放式办公区角落工位，简约现代风格，一张白色极简办公桌，单块显示器，简约的办公椅，桌上有笔记本电脑和手机，开放式办公区，周围有其他空工位，天花板有柔和的白色灯光，整体偏简约但略显冷清，深灰色地面，白色桌面，现代科技办公风格，干净的线条，极简主义，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青色紫色屏幕光，点缀色金色绿色红色，材质为白色极简家具金属框架玻璃，屏幕发出蓝色光芒，灯光为柔和白色顶灯加蓝色屏幕光，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，超高清，专业游戏场景画质', size: '1920x1080' },

  { name: 'scene_desk_trader', category: 'scenes', prompt: '等距视角的现代交易员工位，科技感十足，白色极简L型办公桌，双显示器显示蓝色图表，高级人体工学网椅，桌上有一盆小型绿植，显示器旁有机械键盘和电竞鼠标，工位有RGB氛围灯带（蓝色），开放式办公区中心位置，空间更大，现代化金融科技公司氛围，深灰色地面，白色桌面，蓝色屏幕光，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青色紫色屏幕光，点缀色金色绿色红色，材质为白色极简家具金属框架玻璃，屏幕发出蓝绿光芒，灯光为柔和白色顶灯加蓝色RGB氛围灯，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，超高清，专业游戏场景画质', size: '1920x1080' },

  { name: 'scene_office_mentor', category: 'scenes', prompt: '等距视角的现代高级合伙人办公室，资深交易员风格，大型白色办公桌在中央，透明玻璃隔断，能看到外面的交易区，落地窗可看到现代城市夜景，墙上有大型LED显示屏显示行情图表，一侧有舒适的洽谈区，白色沙发和小茶几，书架上放有几本精装书籍和奖杯，办公桌上有双显示器和咖啡杯，蓝白色调的LED氛围灯，现代简约但不失沉稳大气，深灰地面，白色家具，蓝色屏幕光和窗外城市灯光，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青色紫色屏幕光，点缀色金色，材质为白色极简家具金属框架玻璃隔断，屏幕发出蓝白光芒，灯光为柔和白色顶灯加蓝色氛围灯加窗外城市夜景灯光，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，超高清，专业游戏场景画质', size: '1920x1080' },

  { name: 'scene_library', category: 'scenes', prompt: '等距视角的现代学习中心，科技感图书馆风格，白色极简书架墙，书籍排列整齐，中央有几台学习终端（大屏幕电脑），现代简约的阅读桌椅，墙上嵌有大型触摸显示屏，柔和的白色和蓝色LED照明，玻璃隔断，开放式设计，现代教育培训中心的感觉，白色为主，点缀蓝色科技光效，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青色屏幕光，点缀色金色，材质为白色极简家具金属框架玻璃，屏幕发出蓝白光芒，灯光为柔和白色顶灯加蓝色LED灯带，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，超高清，专业游戏场景画质', size: '1920x1080' },

  { name: 'scene_trading_floor', category: 'scenes', prompt: '等距视角的现代量化交易大厅，高科技金融中心风格，整面墙的超大型LED显示屏，显示蓝色和绿色的图表数据，多排白色交易终端桌，每桌双屏或三屏显示器，显示器发出蓝绿色光芒，深色地毯，白色家具，天花板有现代轨道灯，玻璃隔断能看到外面，专业量化基金交易室的科技感，深色背景，白色桌面，蓝绿屏幕光效，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青绿色屏幕光，点缀色绿色红色图表色，材质为白色极简家具金属框架玻璃，大型LED屏发出蓝绿光芒，灯光为柔和白色轨道灯加蓝绿屏幕光，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，超高清，专业游戏场景画质', size: '1920x1080' },

  { name: 'scene_strategy_room', category: 'scenes', prompt: '等距视角的现代策略研发中心，程序员工作室风格，大型办公桌配三块以上显示器，显示器显示深色代码界面，彩色语法高亮，墙上挂有白色书写板，画有流程图，角落有站立式办公桌，机械键盘，电竞鼠标，RGB灯效（紫色和青色），咖啡杯和零食在桌上，现代科技公司研发部门的感觉，深色背景，白色家具，紫青色霓虹光效，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹紫青色屏幕光，点缀色金色，材质为白色极简家具金属框架玻璃，屏幕发出紫青色RGB光芒，灯光为柔和白色顶灯加紫青色RGB氛围灯，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，超高清，专业游戏场景画质', size: '1920x1080' },

  { name: 'scene_partner_office', category: 'scenes', prompt: '等距视角的现代顶级合伙人办公室，金融精英风格，全景落地玻璃窗，可看到壮观的城市天际线夜景，大型白色极简办公桌，现代设计师沙发和茶几休息区，墙上有装饰性的LED艺术装置，一侧有小型吧台和酒柜，高级地毯，艺术品摆件，金色点缀的装饰元素，天花板有艺术吊灯，奢华而不张扬的现代商务风，深色地面，白色家具，金色点缀，窗外城市灯光，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青色，点缀色金色，材质为白色极简家具金属框架玻璃落地窗，LED艺术装置发出蓝白光芒，灯光为艺术吊灯加窗外城市夜景灯光，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，超高清，专业游戏场景画质', size: '1920x1080' },

  // 物件 1024x1024
  { name: 'prop_bookshelf', category: 'props', prompt: '等距视角的现代白色极简书架，独立摆放，五层设计，整齐摆放彩色书籍，书籍按颜色渐变排列，白色金属框架，简洁线条，底部有开放式储物格，柔和的白色LED顶部照明，现代简约设计风格，白色为主，点缀书籍的彩色，书脊上无可见文字，主色调白色家具配金属银框架，辅助色书籍彩色，材质为白色金属框架，灯光为顶部柔和白色LED照明，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无品牌Logo，透明背景，超高清，专业游戏画质', size: '1024x1024' },

  { name: 'prop_computer_desk', category: 'props', prompt: '等距视角的现代学习终端工作站，白色极简办公桌，大屏幕显示器显示蓝色界面，无线键盘和鼠标，桌上有一本笔记本，现代简约办公椅，显示器发出柔和的蓝色光，现代教育培训中心风格，白色为主，蓝色屏幕光，屏幕上无可见文字，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青色屏幕光，材质为白色极简家具金属框架，屏幕发出蓝色光芒，灯光为柔和白色顶灯加蓝色屏幕光，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，透明背景，超高清，专业游戏画质', size: '1024x1024' },

  { name: 'prop_phone', category: 'props', prompt: '等距视角的现代智能手机，放在桌上，全面屏设计，极窄边框，深蓝或黑色机身，屏幕显示简单的电话图标，屏幕发出蓝色光芒，现代数码设备风格，深色机身，蓝色屏幕光，屏幕上只有简单图标，无可见文字，主色调深蓝黑色机身，辅助色蓝色屏幕光，材质为金属玻璃机身，屏幕发出蓝色光芒，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无品牌Logo，透明背景，超高清，专业游戏画质', size: '512x512' },

  { name: 'prop_glass_door', category: 'props', prompt: '等距视角的现代玻璃办公门，金属边框玻璃门，磨砂玻璃效果，银色金属门把手，现代极简门框，玻璃有轻微的蓝色反光，现代办公空间门风格，银灰金属框，透明蓝灰玻璃，门上无可见文字或标志，主色调银灰金属框架，辅助色蓝灰玻璃反光，材质为金属框架加磨砂玻璃，玻璃有轻微蓝色反光，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无品牌Logo，透明背景，超高清，专业游戏画质', size: '512x1024' },

  { name: 'prop_coffee_cup', category: 'props', prompt: '等距视角的现代咖啡杯，简约白色陶瓷杯，有热气升腾效果，杯口有轻微的咖啡色，放在白色桌面上，现代简约风格，纯白色，轻微咖啡色，无可见文字或图案，主色调纯白陶瓷，辅助色轻微咖啡色，材质为白色陶瓷，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无品牌Logo，透明背景，超高清，专业游戏画质', size: '256x256' },

  { name: 'prop_trading_terminal', category: 'props', prompt: '等距视角的现代交易终端工作站，白色办公桌配双显示器，显示器显示交易界面（深色背景），专业交易键盘，电竞鼠标和鼠标垫，显示器发出蓝绿色光，现代量化交易员工作站风格，白色桌面，蓝绿屏幕光效，屏幕上无可见文字细节，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹蓝青绿色屏幕光，材质为白色极简家具金属框架，屏幕发出蓝绿光芒，灯光为柔和白色顶灯加蓝绿屏幕光，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，透明背景，超高清，专业游戏画质', size: '1024x1024' },

  { name: 'prop_code_station', category: 'props', prompt: '等距视角的程序员代码工作站，大型显示器显示深色代码编辑器界面，彩色语法高亮可见，机械键盘（带RGB背光），多显示器设置，显示器发出紫青色光，桌上有一杯咖啡，现代开发者工作站风格，白色桌面，紫青色霓虹光效，屏幕上无可见代码细节，主色调深灰深蓝背景配白色家具金属银，辅助色霓虹紫青色屏幕光，材质为白色极简家具金属框架，屏幕发出紫青色RGB光芒，灯光为柔和白色顶灯加紫青色RGB氛围灯，2.5D等距视角游戏美术风格，矢量感细节，赛博朋克办公场景感，无文字，无标志，无人物，无品牌Logo，透明背景，超高清，专业游戏画质', size: '1024x1024' },

  // 角色
  { name: 'char_mentor_portrait', category: 'characters', prompt: '角色肖像，中年中国男性，导师形象，友好且经验丰富的面容，短发微白，温暖的自信微笑，穿着现代商务休闲装（无领带衬衫），亲切且智慧的表情，柔和的工作室灯光，暖色调，肖像风格，肩部和头部可见，主色调暖色肤色配商务休闲装，辅助色柔和灯光，材质为2D角色美术，灯光为柔和工作室灯光，2D风格化半写实角色美术，矢量感细节，现代游戏角色设计，无文字，无标志，无品牌Logo，圆形画框，透明背景，超高清，专业游戏角色画质', size: '512x512' },

  // UI元素
  { name: 'ui_panel_dialog', category: 'ui', prompt: 'UI设计元素，对话框背景面板，圆角矩形，深色半透明背景带模糊效果，细微的蓝色边框发光，现代毛玻璃风格，从深蓝到更深蓝的渐变，柔和阴影，简洁现代设计，可九宫格缩放，主色调深蓝半透明背景，辅助色蓝色边框发光，材质为毛玻璃效果，灯光为柔和内发光，2.5D游戏UI风格，矢量感细节，现代游戏界面设计，无文字，无标志，无品牌Logo，无背景，超高清，专业游戏UI画质', size: '1024x512' },

  { name: 'ui_panel_side', category: 'ui', prompt: 'UI设计元素，侧边面板背景，高圆角矩形，深色半透明带模糊效果，细微的蓝色边框发光，现代毛玻璃风格，左侧边缘有柔和阴影，可缩放，主色调深蓝半透明背景，辅助色蓝色边框发光，材质为毛玻璃效果，灯光为柔和内发光，2.5D游戏UI风格，矢量感细节，现代游戏界面设计，无文字，无标志，无品牌Logo，无背景，超高清，专业游戏UI画质', size: '800x1600' },

  { name: 'ui_button_primary', category: 'ui', prompt: 'UI设计元素，主要操作按钮，圆角矩形，蓝色到青色的渐变填充，细微的内发光效果，柔和阴影，现代游戏UI风格，主色调蓝青渐变，材质为扁平UI元素，灯光为内发光效果，2.5D游戏UI风格，矢量感细节，现代游戏界面设计，无文字，无标志，无品牌Logo，无背景，超高清，专业游戏UI画质', size: '320x96' },

  { name: 'ui_button_secondary', category: 'ui', prompt: 'UI设计元素，次要操作按钮，圆角矩形，深灰色填充带细微边框，细微的内阴影，柔和阴影，现代游戏UI风格，主色调深灰，辅助色细微边框，材质为扁平UI元素，2.5D游戏UI风格，矢量感细节，现代游戏界面设计，无文字，无标志，无品牌Logo，无背景，超高清，专业游戏UI画质', size: '320x96' },

  { name: 'ui_popup_reward', category: 'ui', prompt: 'UI设计元素，奖励弹窗背景，装饰性圆角矩形，金色发光边框，角落有闪光效果，庆祝风格，深色渐变背景，华丽框架设计，现代游戏庆祝风格，主色调深色渐变背景，辅助色金色发光边框，点缀色闪光效果，材质为装饰性UI元素，灯光为金色发光效果，2.5D游戏UI风格，矢量感细节，现代游戏界面设计，无文字，无标志，无品牌Logo，无背景，超高清，专业游戏UI画质', size: '960x800' },

  // 图标
  { name: 'icon_nav_set', category: 'icons', prompt: '游戏导航图标集，一行5个图标横向排列：1.办公桌图标-简约桌面轮廓，2.人物导师图标-简约人形，3.书籍图书馆图标-打开的书，4.图表交易图标-上升趋势线，5.代码策略图标-尖括号符号，风格扁平设计，单色白色，简洁现代游戏图标，简单几何形状，清晰可辨，主色调白色单色，材质为扁平UI元素，2.5D游戏图标风格，矢量感细节，现代游戏界面设计，无文字，无标志，无品牌Logo，透明背景，超高清，专业游戏UI画质', size: '640x128' },

  { name: 'icon_fab_call', category: 'icons', prompt: 'UI元素，呼叫导师的浮动操作按钮，圆形按钮，紫色到蓝色渐变背景，中心有白色电话图标，轻微发光效果，柔和阴影，现代游戏FAB风格，主色调紫蓝渐变，辅助色白色图标，材质为扁平UI元素，灯光为轻微发光效果，2.5D游戏UI风格，矢量感细节，现代游戏界面设计，无文字，无标志，无品牌Logo，透明背景，超高清，专业游戏UI画质', size: '128x128' },
];

// 调用火山引擎 API 生成图片
function generateImage(asset) {
  return new Promise((resolve, reject) => {
    const requestBody = JSON.stringify({
      model: 'doubao-seedream-5-0-260128',
      prompt: asset.prompt,
      sequential_image_generation: 'disabled',
      response_format: 'url',
      size: '2K',
      stream: false,
      watermark: false
    });

    const options = {
      hostname: 'ark.cn-beijing.volces.com',
      port: 443,
      path: '/api/v3/images/generations',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Length': Buffer.byteLength(requestBody)
      }
    };

    console.log(`\n🎨 正在生成: ${asset.name}...`);

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', async () => {
        try {
          const response = JSON.parse(data);

          if (response.error) {
            console.error(`❌ 生成失败 ${asset.name}:`, response.error);
            reject(response.error);
            return;
          }

          if (response.data && response.data[0] && response.data[0].url) {
            const imageUrl = response.data[0].url;
            console.log(`✅ 图片URL获取成功: ${imageUrl.substring(0, 50)}...`);

            // 下载图片
            await downloadImage(imageUrl, asset);
            resolve();
          } else {
            console.error(`❌ 响应格式错误:`, data.substring(0, 200));
            reject('Invalid response format');
          }
        } catch (e) {
          console.error(`❌ 解析响应失败:`, e.message);
          reject(e);
        }
      });
    });

    req.on('error', (e) => {
      console.error(`❌ 请求失败:`, e.message);
      reject(e);
    });

    req.write(requestBody);
    req.end();
  });
}

// 下载图片
function downloadImage(url, asset) {
  return new Promise((resolve, reject) => {
    const categoryDir = path.join(ASSETS_DIR, asset.category);
    ensureDir(categoryDir);

    const filePath = path.join(categoryDir, `${asset.name}.png`);
    const file = fs.createWriteStream(filePath);

    const protocol = url.startsWith('https') ? https : http;

    protocol.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        // 处理重定向
        downloadImage(response.headers.location, asset).then(resolve).catch(reject);
        return;
      }

      response.pipe(file);

      file.on('finish', () => {
        file.close();
        console.log(`💾 已保存: ${filePath}`);
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(filePath, () => {});
      console.error(`❌ 下载失败 ${asset.name}:`, err.message);
      reject(err);
    });
  });
}

// 延迟函数
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 主函数
async function main() {
  console.log('🚀 开始生成游戏图片...');
  console.log(`📁 保存目录: ${ASSETS_DIR}`);
  console.log(`📊 共 ${assets.length} 张图片需要生成\n`);

  ensureDir(ASSETS_DIR);
  ensureDir(path.join(ASSETS_DIR, 'scenes'));
  ensureDir(path.join(ASSETS_DIR, 'props'));
  ensureDir(path.join(ASSETS_DIR, 'ui'));
  ensureDir(path.join(ASSETS_DIR, 'characters'));
  ensureDir(path.join(ASSETS_DIR, 'icons'));
  ensureDir(path.join(ASSETS_DIR, 'effects'));

  let success = 0;
  let failed = 0;

  for (let i = 0; i < assets.length; i++) {
    const asset = assets[i];
    console.log(`\n[${i + 1}/${assets.length}] 处理: ${asset.name}`);

    try {
      await generateImage(asset);
      success++;

      // 每次请求后等待一段时间，避免频率限制
      if (i < assets.length - 1) {
        console.log('⏳ 等待3秒...');
        await delay(3000);
      }
    } catch (error) {
      console.error(`❌ 失败: ${asset.name}`, error);
      failed++;

      // 失败后等待更长时间
      console.log('⏳ 等待5秒后继续...');
      await delay(5000);
    }
  }

  console.log('\n\n========== 生成完成 ==========');
  console.log(`✅ 成功: ${success}`);
  console.log(`❌ 失败: ${failed}`);
  console.log(`📁 保存位置: ${ASSETS_DIR}`);
}

main().catch(console.error);