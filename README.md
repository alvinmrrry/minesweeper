# Minesweeper · 扫雷（100×100）

经典扫雷，支持 **100×100 巨型棋盘**（10,000 格 / 2,000 雷）与经典难度。TypeScript + Vite + Canvas 2D，零运行时依赖，纯原创程序化绘制与 WebAudio 音效（可选）。

## 在线试玩

https://alvinmrrry.github.io/minesweeper/

## 难度

| 难度 | 棋盘 | 雷数 |
|---|---|---|
| 初级 | 9×9 | 10 |
| 中级 | 16×16 | 40 |
| 高级 | 30×16 | 99 |
| 巨型（默认） | 100×100 | 2000 |

## 操作

| 操作 | 功能 |
|---|---|
| 左键 | 翻开格子（首次点击及周围 8 格必安全） |
| 右键 | 插旗 / 取消插旗 |
| 中键 或 左右键同按 | 和弦：数字周围旗数等于数字时翻开其余邻格 |
| 拖拽 | 平移棋盘（巨型棋盘必备） |
| 滚轮 | 以光标为中心缩放 |
| R / F / + / − / 1–4 | 重开 / 适应窗口 / 缩放 / 切换难度 |

## 开发

```bash
npm ci
npm run dev        # http://127.0.0.1:5174
npm run typecheck
npm test
npm run build
```

架构与协作契约见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。
