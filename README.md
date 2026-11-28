<div align="center">

<img src="docs/logo.png" width="110" alt="DoIT logo" />

# DoIT · 个人任务管理 App

一个 vibe coding 出来的个人任务管理应用：React + TypeScript + Capacitor 打包成安卓 APK，数据存云端，换设备登录同一邮箱自动同步。内置一个 LLM 周小结助手「小Do」，会根据你的完成记录写一段鼓励式复盘。

> 这个项目从需求、设计、编码到打包发布，全程由人与 AI Agent 对话协作完成（vibe coding）。仓库保留完整源码，供学习与二次开发。

**[📦 下载安卓 APK（v2.4）](https://github.com/Nereusli/DoIT--APP/releases/download/v2.4/DoIT-v2.4.apk)** · **[🌐 网页版直接用](https://my-tasks-05994.app.workbuddy.host/?sharecode=ZGDDKBAY7S)** · **[📄 全部版本](https://github.com/Nereusli/DoIT--APP/releases)**

</div>

---

## 截图预览

| 今日待办 | 周计划 | 月计划 | 快捷创建 |
|---|---|---|---|
| ![今日待办](docs/screenshots/today.jpg) | ![周计划](docs/screenshots/plan-week.jpg) | ![月计划](docs/screenshots/plan-month.jpg) | ![快捷创建](docs/screenshots/fab-menu.jpg) |

| 长期打卡 | 随手记 | 完成历史 | 小Do 周小结 |
|---|---|---|---|
| ![长期打卡](docs/screenshots/habits.jpg) | ![随手记](docs/screenshots/notes.jpg) | ![完成历史](docs/screenshots/history.jpg) | ![小Do周小结](docs/screenshots/xiaodo-summary.jpg) |

---

## 下载与使用

- **安卓 App**：直接下载 [Release 里的 APK](https://github.com/Nereusli/DoIT--APP/releases/download/v2.4/DoIT-v2.4.apk) 安装（Android 8+）。APK 的 WebView 加载线上网页，所以后续功能更新无需重装、打开即最新版
- **网页版**：手机 / 电脑浏览器直接访问 [在线地址](https://my-tasks-05994.app.workbuddy.host/?sharecode=ZGDDKBAY7S)，和 App 同一套账号与数据
- **账号**：任一入口用邮箱验证码注册登录，多设备登录同一邮箱自动同步

---

## 功能

- **今日待办**：当天该做的事自动汇总；紧急 / 逾期任务红色置顶，完成的变灰折叠到底部
- **循环任务**：每日、每周（选周几）、每 N 天（从起始日算起）三种节奏
- **跨天项目**：如「两个月写完论文」，可拆子任务、看进度百分比，能按周 / 月视图排布
- **周 / 月计划**：日历 + 项目推进条 + 按时间段（上午 / 中午 / 下午 / 晚上）的时间轴
- **长期目标**：只打卡不占日期，累计次数 / 本周次数 / 上次打卡时间
- **随手记**：双列便签卡、标签（支持两级）、搜索、置顶
- **批量管理**：长按任务 / 项目 / 笔记进入多选，批量完成、归档、删除
- **提醒**：到点本地通知 + 振动，关闭 App 也能响；可选同步到系统闹钟
- **主题**：6 套莫兰迪 / 渐变淡色主题，跟随账号云端同步
- **小Do 周小结**：基于近 7 天完成记录调用大模型流式生成复盘，模型不可用时降级为本地规则总结
- **多设备同步**：邮箱验证码登录，手机 / 电脑同账号自动同步

---

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vite 5 + React 18 + TypeScript 5 |
| 移动端 | Capacitor 6 → Android（含原生 Java 插件：通知、闹钟、电池白名单） |
| 后端 | WorkBuddy 云服务（BaaS）：邮箱 OTP 登录、PostgreSQL、行级权限 RLS |
| AI | 云服务免密钥 LLM（`hunyuan-chat`，流式）做周小结，带本地降级兜底 |
| 部署 | 网页部署到静态托管，APK 的 WebView 直接加载线上地址 |

---

## 目录结构

```
doit-app/
├── src/
│   ├── App.tsx              主框架：状态、数据读写、页面切换
│   ├── types.ts             数据结构（Task / Project / Note / Completion / Profile）
│   ├── publicConfig.ts      云端配置（从环境变量读取）
│   ├── vite-env.d.ts        环境变量类型声明
│   ├── components/          各页面与编辑器组件
│   └── lib/
│       ├── api.ts           云端 CRUD
│       ├── recurrence.ts    循环规则 + 紧急度判定（核心算法）
│       ├── agent.ts         「小Do」周小结 Agent（LLM + 本地降级）
│       ├── notify.ts        本地通知排程（精确闹钟 + 非精确降级）
│       ├── native.ts        原生插件桥封装（闹钟 / 电池白名单）
│       ├── themes.ts        主题配色
│       └── ...
├── android/                 Capacitor 生成的 Android 工程（含原生插件源码）
├── tools/make_icon.py       App 图标生成脚本（零依赖，手写 PNG）
├── capacitor.config.ts      Capacitor 配置（server.url 需改成你的地址）
└── README.md
```

---

## 本地运行

### 1. 安装依赖

```bash
npm install
```

### 2. 配置云服务

本项目用 WorkBuddy 云服务做后端。你需要有自己的应用实例（拿到 endpoint 和 publishableKey），然后在项目根目录建 `.env.local`：

```env
VITE_CLOUD_ENDPOINT=https://你的应用.app.workbuddy.host
VITE_CLOUD_PUBLISHABLE_KEY=wbpk_你的publishableKey
# 可选：OAuth 中转地址，默认平台公共地址
# VITE_CLOUD_OAUTH_RELAY=https://www.workbuddy.cn/v2/as/genie-baas/oauth
```

`.env.local` 已在 `.gitignore` 里，不会被提交。

### 3. 数据表

云端需要这些表（均开启 RLS，按 `owner_id = auth.uid()` 隔离）：

| 表 | 用途 |
|---|---|
| `tasks` | 任务模板（含 `schedule` / `weekdays` / `interval_days` / `start_time` / `project_id` / `alarm_sync`） |
| `completions` | 完成记录（task_id + date） |
| `projects` | 跨天项目（title / color / start_date / end_date） |
| `notes` | 随手记（title / content / tags[] / pinned） |
| `profiles` | 昵称 / 头像 / 主题 |

字段类型以源码 `src/types.ts` 为准，BIGINT 主键在 `src/lib/api.ts` 里做了 number 映射。

### 4. 启动

```bash
npm run dev          # 浏览器开发
npm run build        # 生产构建到 dist/
```

---

## 打包安卓 APK

1. 准备 JDK 17 + Android SDK，在 `android/local.properties` 里写 `sdk.dir=你的SDK路径`
2. 先把 `capacitor.config.ts` 里的 `server.url` 换成你部署好的线上地址（带你的 sharecode）
3. 构建并同步：

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleRelease    # Windows 用 gradlew.bat
```

4. 想用自己的签名密钥，在 `android/keystore.properties` 配置（该文件已被 gitignore 排除）：

```properties
storeFile=../release.keystore
storePassword=你的密码
keyAlias=你的别名
keyPassword=你的密码
```

不配签名也能打 debug 包（`./gradlew assembleDebug`）。

> 为什么要联网：云端会校验请求来源，`file://` / `capacitor://` 会被拒，所以 APK 的 WebView 直接加载线上网页，而不是打包本地 HTML。好处是改了网页手机上立刻生效、不用重装 APK。

---

## 隐私与数据

- 数据存在作者自己的云服务实例里；仓库源码**不含任何真实账号或密钥**（配置已抽成环境变量），README 中的演示地址仅供体验
- 头像裁剪压缩到 128px 后存云端；随手记、任务文本均按账号隔离
- 「小Do」周小结会把完成记录标题发给云端大模型做总结，如介意可在 `src/lib/agent.ts` 里改成本地总结模式

---

## License

仅供个人学习与二次开发，可自由 fork 修改。如需商用请自行评估所用云服务的条款。
