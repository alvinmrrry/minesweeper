# Minesweeper · 扫雷（16×16）

经典扫雷，默认 **16×16 棋盘（40 雷）**，另支持初级（9×9）、高级（30×16）与可选 **100×100 巨型棋盘**（10,000 格 / 2,000 雷）。TypeScript + Vite + Canvas 2D，零运行时依赖，全部图形由 Canvas 程序化绘制。

## 在线试玩

https://alvinmrrry.github.io/minesweeper/

## 特性

- **默认 16×16 / 40 雷**（中级）；初级 9×9 / 10、高级 30×16 / 99、可选巨型 100×100 / 2,000。
- 完整触屏支持：点按翻开、长按插旗、双击数字和弦、单指拖动平移、双指捏合缩放（手机可直接游玩）。
- 首次翻开 3×3 必安全；零格迭代洪泛展开；数字 1–8 使用经典配色。
- 右键插旗 / 取消插旗；剩余雷数实时更新，插旗超过雷数时显示负数（如 `-01`）并提示。
- 和弦：中键，或左右键同按已翻开数字；周围旗数等于数字时一次翻开其余邻格。
- 拖拽平移、滚轮以光标为中心缩放、+ / − / 适应窗口按钮与键盘快捷键。
- 计时器（首次翻开启动、通关/踩雷冻结）、最佳时间与通关统计持久化到 `localStorage`。
- 高 DPI（devicePixelRatio）Canvas、响应式工具栏（480×800 窄屏不溢出）、无外部字体或图片资源。
- 巨型棋盘性能优化：仅绘制可见格子，批量绘制隐藏/已翻开底色，缩小到极小格时用 1px 网格代替浮雕斜面（LOD）。

## 难度

| 难度 | 棋盘 | 雷数 |
|---|---|---|
| 初级 `easy` | 9×9 | 10 |
| 中级（默认）`medium` | 16×16 | 40 |
| 高级 `expert` | 30×16 | 99 |
| 巨型（可选）`giant` | 100×100 | 2000 |

支持 `?preset=easy|medium|expert|giant` 直接打开指定难度；非法值回退到默认中级。

## 每日挑战

访问 `?daily=` 进入每日挑战模式，每天使用固定中级棋盘（16×16 / 40 雷）和确定性种子（`minesweeper:<dateKey>`）。

- `?daily=`（空值）= 今天的挑战。
- `?daily=YYYY-MM-DD` = 指定日期的挑战；非法日期回退到普通模式。
- 每日挑战优先于 `?preset=`，且不会读取/写入个人会话与统计，避免污染普通难度数据。
- 切换难度（点击难度按钮或按 1–4）会立即退出每日挑战，回到普通模式。

示例：`https://alvinmrrry.github.io/minesweeper/?daily=`

## 统计面板

点击工具栏「📊」按钮或按 `Escape` 打开/关闭统计面板，查看各难度的场次、胜场、胜率、最佳时间与近期对局。

## 操作

### 鼠标 / 键盘

| 操作 | 功能 |
|---|---|
| 左键 | 翻开格子（首次点击及周围 8 格必安全；移动 ≤5px 仍算点击，>5px 拖拽平移） |
| 右键 | 插旗 / 取消插旗 |
| 中键 或 左右键同按 | 和弦：数字周围旗数等于数字时翻开其余邻格 |
| 拖拽 | 平移棋盘（巨型棋盘必备） |
| 滚轮 | 以光标为中心缩放 |
| R / F / + / − / 1–4 | 重开 / 适应窗口 / 缩放 / 切换难度（1 初级、2 中级、3 高级、4 巨型） |
| 📊 / Escape | 打开/关闭统计面板 |

### 触屏 / 手机

| 手势 | 功能 |
|---|---|
| 点按 | 翻开格子 |
| 长按 350ms | 插旗 / 取消插旗（有振动反馈） |
| 双击已翻开数字 | 和弦：旗数匹配时翻开其余邻格 |
| 单指拖动 | 平移棋盘 |
| 双指捏合 | 以两指中点为锚点缩放，同步平移 |

小技巧见 [docs/tips.md](docs/tips.md)。

## 开发

```bash
npm ci
npm run dev        # http://127.0.0.1:5174
npm run typecheck
npm test
npm run build
```

架构与协作契约见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)；实现说明见
[docs/NOTES-core.md](docs/NOTES-core.md)、[docs/NOTES-ui.md](docs/NOTES-ui.md)、
[docs/NOTES-render.md](docs/NOTES-render.md)、[docs/NOTES-qa.md](docs/NOTES-qa.md)。

## 浏览器冒烟测试（Orca 内嵌浏览器）

`scripts/browser-smoke.mjs` 是零额外依赖的 Node 24 脚本，通过 Orca CLI 驱动真实浏览器，覆盖默认
16×16/40 加载、Canvas 像素采样、翻开/插旗/和弦、HUD 与计时器、负数雷数、踩雷/通关覆盖层、统计与
最佳时间、难度切换与 `?preset=`、缩放/滚轮/拖拽/点击坐标准确性、巨型棋盘性能、480×800 与
1200×700 响应式布局、以及全程零 console error/warning。

要求：本机 Orca 正在运行，`ORCA_CLI_COMMAND` 已设置（或 `orca-ide` 在 PATH 中）。

```bash
# 终端 1：启动开发服务器（脚本使用 DEV-only 的 window.__minesweeper 钩子）
npm run dev -- --port 5174 --host 127.0.0.1

# 终端 2：运行冒烟测试（约 45 秒）
node scripts/browser-smoke.mjs
```

常用选项：

```bash
node scripts/browser-smoke.mjs --url http://127.0.0.1:5174/  # 自定义地址
node scripts/browser-smoke.mjs --keep-tab                    # 保留浏览器标签页
node scripts/browser-smoke.mjs --bench-runs 30               # 巨型棋盘渲染基准次数
```

脚本逐项打印 `PASS` / `FAIL`，任何失败或致命错误都会以非零状态退出；截图复制到
`/tmp/minesweeper-smoke-<时间戳>/`。DEV 钩子由 `import.meta.env.DEV` 保护，生产构建会完全剔除
（可用 `grep -R "__minesweeper" dist` 验证无结果）。最近一次运行结果与性能数据记录在
[docs/NOTES-qa.md](docs/NOTES-qa.md)。
