# 校园药品到期提醒与服药记录系统

> 《人工智能导论》课程设计作品 · 学号 2026741108 · 姓名 刘文浩
> 陇东学院 数学与信息工程学院 人工智能专业

一个**纯前端、免后端、免安装**的校园药品管理 Web 应用，支持药品信息增删改查、有效期到期预警、每日服药计划、一键打卡、近 7 天服药依从率统计与本地数据持久化。

## 一、功能特性

- **首页仪表盘**：药品总数、即将过期（30 天内）、已过期、今日待服四项统计；到期预警列表（红 / 橙 / 绿三档）；今日服药安排；近 7 天依从率柱状图。
- **药品库**：药品列表、关键词模糊搜索（名称 / 规格 / 备注）、按状态筛选（全部 / 正常 / 即将过期 / 已过期）、新增 / 编辑 / 删除。
- **服药记录**：按日期查看当日服药计划，支持打卡与撤销；近 7 天依从率图表；最近打卡记录倒序展示。
- **系统说明**：功能介绍、技术栈、AI 工具使用声明，以及“恢复演示数据 / 清空全部数据”。
- **数据持久化**：全部数据保存在浏览器 `localStorage`，刷新不丢失；首次打开自动播种 8 种示例药品与近 7 天历史打卡，便于直接体验与截图。

## 二、技术栈

| 层次 | 技术 | 说明 |
| --- | --- | --- |
| 表现层 | HTML5 + CSS3 | 语义化标签、Flex/Grid 布局、响应式、CSS 变量主题 |
| 业务逻辑层 | 原生 JavaScript（ES6） | 无框架、无构建、无外部 CDN 依赖 |
| 数据层 | localStorage | 键名 `campus_medicine_data_v1` |
| 测试 | Playwright + 系统 Chromium | 12 项功能用例自动化测试与高清截图 |
| AI 辅助 | 豆包 Doubao | 需求分析、代码生成、缺陷调试、测试与报告辅助 |

## 三、目录结构

```
medicine-site/
├── index.html              # 单页应用入口（四个视图 + 弹窗）
├── css/styles.css          # 样式表（主题、布局、表格、图表、弹窗、响应式）
├── js/app.js               # 全部业务逻辑（数据层、渲染、打卡、统计、事件）
├── screenshots/            # 报告用高清截图（300dpi 元数据，共 12 张）
├── tests/
│   ├── run_tests.py        # Playwright 功能测试脚本（输出 test-results.json）
│   ├── capture_shots.py    # 干净演示数据截图脚本
│   ├── capture_diagrams.py # 架构图 / 功能结构图截图脚本
│   ├── diagrams.html       # 架构图与功能结构图源文件
│   └── test-results.json   # 最近一次测试结果（12/12 通过）
├── prompts/
│   └── 关键提示词记录.md    # AI 辅助开发关键提示词与迭代记录
└── README.md
```

## 四、运行方法

### 方式 1：直接双击打开（最简单）

用 Chrome / Edge / Firefox 等现代浏览器直接打开 `index.html` 即可，无需服务器、无需联网。

### 方式 2：本地静态服务器（推荐，便于截图与测试）

```bash
cd medicine-site
python3 -m http.server 8000
# 浏览器访问 http://localhost:8000
```

### 方式 3：运行自动化测试

```bash
pip install playwright
# 若使用系统 Chromium，可在 run_tests.py 中修改 executable_path
python3 tests/run_tests.py
```

测试结果写入 `tests/test-results.json`，截图写入 `screenshots/`。

## 五、数据与隐私说明

- 本系统**不连接任何服务器**，药品与打卡数据仅保存在当前浏览器本地，不上传、不收集个人信息。
- 清除浏览器站点数据会删除本地记录；可在“系统说明”页一键恢复演示数据或清空数据。
- 演示数据中的药品名称、有效期与打卡记录均为虚构示例，不构成任何用药建议；真实用药请遵医嘱。

## 六、AI 辅助开发声明

本项目在豆包（Doubao）辅助下完成需求梳理、界面与代码生成、缺陷定位、测试用例设计与报告撰写；所有代码均经本人阅读、运行与测试验证，系统功能与测试结果真实可复现。详见 `prompts/关键提示词记录.md` 与课程报告“AI 工具使用声明”章节。

## 七、上传 GitHub 建议

1. 在 GitHub 新建仓库，例如 `campus-medicine-reminder`。
2. 在本目录执行：

```bash
git init
git add .
git commit -m "校园药品到期提醒与服药记录系统 v1.0"
git branch -M main
git remote add origin https://github.com/<你的用户名>/campus-medicine-reminder.git
git push -u origin main
```

3. 可在仓库 Settings → Pages 中选择 `main` 分支根目录，开启 GitHub Pages 在线预览。
4. 课程报告中填写实际仓库地址与在线预览地址（如已部署）。
