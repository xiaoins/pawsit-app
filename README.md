# PawSit 爪伴 · 业务前端

社区宠物寄养与上门喂养预约平台的业务前端，包含 **宠物主人端**、**服务人员端** 与 **管理员后台**。

- 技术栈：Vue 3 + Vite + Element Plus + Pinia + Vue Router
- 开发端口：`5180`
- 后端接口：本地默认 `http://localhost:8080`；生产环境通过 `functions/api/[[path]].js` 同源代理到服务器，避免 HTTPS 混合内容
- 官网 / 品牌叙事站：[pawsit-story](https://github.com/xiaoins/pawsit-story)

## 界面预览

| 宠主登录 | 宠主首页 |
| --- | --- |
| ![登录](docs/images/login.png) | ![宠主首页](docs/images/owner-home.png) |

| 预约与费用试算 | 护理师工作台 |
| --- | --- |
| ![预约](docs/images/owner-booking.png) | ![护理师工作台](docs/images/sitter-dashboard.png) |

| 管理员运营概览 | 管理员用户管理 |
| --- | --- |
| ![管理概览](docs/images/admin-dashboard.png) | ![用户管理](docs/images/admin-users.png) |

![服务项目管理](docs/images/admin-services.png)

## 功能概览

### 宠物主人（C 端）

- 首页推荐护理师、预约时段入口、我的宠物与最近订单
- 宠物档案增删改查（种类、品种、体重、疫苗、习性）
- 预约服务：寄养 / 上门喂养 / 遛狗，选择日期与时间段，服务端试算费用
- 模拟支付、取消订单（已支付未开始可退款）、查看喂养记录
- 确认服务完成、5 星评价、历史订单查询

### 服务人员（B 端）

- 工作台：待接单、今日安排、累计收入与评分
- 订单管理：接单 / 拒单、开始服务（签到）、填写喂养记录、提交完成
- 服务记录、收益结算明细、个人资料与审核状态

### 管理员（`/admin`）

- 运营概览：用户、订单、GMV、订单状态分布
- 用户管理：新增 / 编辑 / 删除 / 启禁用
- 服务人员审核：通过 / 驳回 / 删除
- 场所管理：新增 / 编辑 / 删除 / 开关
- 服务项目管理：新增 / 编辑 / 删除 / 上下架
- 订单管理：多条件查询、管理员取消退款、Excel 导出

角色之间相互隔离：宠主与护理师不能互相跳转，只能退出后重新登录；管理员登录后自动进入 `/admin`。

## Cloudflare Pages 部署

- 构建命令：`npm run build`，输出目录：`dist`
- `functions/api/[[path]].js` 会把浏览器发往同源 `/api/*` 的请求代理到线上后端 `https://edinburgh-imported-encyclopedia-criticism.trycloudflare.com`
- 生产构建自动使用相对路径 API（`import.meta.env.PROD`），无需在浏览器里写死 IP
- 推送到 `main` 后由 Cloudflare Pages 自动构建发布

## 快速开始

### 1. 启动后端

```bash
cd D:/study/javaweb/code/backend/pawsit-backend
java -jar target/pawsit-backend.jar
# 或 mvn spring-boot:run
```

后端默认端口 `8080`，数据库为 Docker 中的 MySQL（`root/123456`，库名 `pawsit`）。

### 2. 启动前端

```bash
cd D:/soft/tool/code/obsidian/projects/pawsit-app
npm install
npm run dev
```

打开 <http://localhost:5180>。若后端端口不是 8080：

```bash
# .env.development 或 .env.local
VITE_API_BASE_URL=http://localhost:8090
```

### 3. 演示账号

| 角色 | 手机号 | 邮箱 | 密码 |
| --- | --- | --- | --- |
| 管理员 | 13800000000 | admin@pawsit.cn | 123456 |
| 宠物主人 | 13800000002 | owner@pawsit.cn | 123456 |
| 服务人员 | 13900000001 | sitter1@pawsit.cn | 123456 |
| 服务人员 | 13900000002 | sitter2@pawsit.cn | 123456 |

- 手机验证码为模拟通道，会自动填入。
- 邮箱验证码默认模拟；后端配置真实 SMTP 后会发送真实邮件，需要到邮箱查收。

## 目录结构

```text
pawsit-app
├── docs/images/          # README 截图
├── src
│   ├── api/              # 认证、宠物、订单、管理端接口封装
│   ├── components/       # 侧栏、时间选择、服务记录弹窗等
│   ├── layouts/          # AppShell / SitterShell / AdminShell
│   ├── router/           # 路由与角色守卫
│   ├── stores/           # Pinia 会话与预约状态
│   ├── styles/           # 设计 token 与全局样式
│   ├── utils/            # 状态映射、时间、媒体等工具
│   └── views/            # 宠主端 / 护理师端 / admin 页面
└── tools/                # Playwright 端到端测试
```

## 端到端测试

需先启动后端、MySQL 与前端（`5180`）：

```bash
node tools/auth-check.mjs          # 认证与角色守卫
node tools/owner-live-check.mjs    # 宠主端
node tools/sitter-live-check.mjs   # 护理师端
node tools/admin-check.mjs         # 管理端查询/审核/导出
node tools/admin-crud-check.mjs    # 管理端增删改
node tools/full-flow-check.mjs     # 下单→支付→履约→确认→评价
```

截图输出在 `.shots/`。

## 关联仓库

- 后端：<https://github.com/xiaoins/pawsit-backend>
- 官网：<https://github.com/xiaoins/pawsit-story>
- Gitee 镜像：<https://gitee.com/xiaoins_07/pawsit-app>