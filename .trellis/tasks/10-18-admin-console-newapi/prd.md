# 管理后台 New API 风格改版（父任务）

## 范围
本项目 `frontend/src/admin.js` + `frontend/src/styles.css`（管理后台 `?admin=dashboard`）按 New API（`D:\My2KProjects\new-api\web`）布局改版；后端 `backend/server.js` 增加多令牌管理。
参考成功案例：`D:\My2KProjects\codebuddy2api-ui_template`（只参考布局手法，不照抄其问题）。

## 需求
1. 色调保持本项目原有 Azure Stream 配色（DESIGN.md / styles.css 现有变量），不换成 New API 配色。
2. 圆角：统一采用 New API 0.5 档（`--radius: 0.5rem`，sm/md/lg 由其派生，参考 MD3 标准圆角），所有面板/卡片/弹窗/按钮不得再用大圆角。
3. 布局参考 New API：左侧边栏 + 顶栏 + 主体。头像/账号/退出放到右上角顶栏。
4. 侧边栏可展开/收起，带过渡动画（参考 New API sidebar 的 width/transform transition）。
5. 删除：侧边栏「管理工作区 / 管理员」卡片、侧边栏底部「管理员会话」、主体底部「AzureKiln · 管理控制台」页脚。
6. 不出现重复元素：重复标题、重复面包屑、卡片上下多余分割线、重复进度条等。
7. 不改崩原有界面：公开下载页（main.js）完全不受影响；后台已有功能（统计、文件管理、链接管理、访客 IP、编辑弹窗）全部保留可用。
8. 多令牌：当前仅单个 `ADMIN_IMPORT_TOKEN`。新增可创建多个管理令牌（DB 存哈希、可命名、启用/停用/删除、最近使用时间），`ADMIN_IMPORT_TOKEN` 保留为兜底超级令牌；后台新增「令牌管理」页。

## 子任务分工
- pi-1 布局骨架（壳/侧栏/顶栏/路由/圆角 token）
- pi-2 现有页面内容迁移与去重（概览、文件、链接、访客、弹窗）
- pi-3 后端多令牌 API + schema 迁移
- pi-4 令牌管理前端页 + 全量检查（最终 code review / build）

## 验收
- `cd frontend && npm run build` 通过；后端 `node --check backend/server.js` 通过。
- 每个改动单元立即 conventional commit（`feat(admin): ...` / `fix(admin): ...` / `feat(api): ...`），只 add 自己改的文件。
- 不提交 `backend/.env`、不碰已有未提交的 `backend/*.sql` 删除与 `backend/importer.py`。
