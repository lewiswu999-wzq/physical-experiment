# Michelson AI Lab

“Michelson AI Lab / 迈克尔逊干涉智能测量与实验指导系统”是一个面向大学生物理实验竞赛展示场景的 React + TypeScript + Tailwind CSS 单页 Dashboard。当前版本已经从纯前端模拟升级为“前端 Dashboard + Python FastAPI WebSocket 后端”的联调结构：后端现阶段模拟采集数据，后续可在 `backend/server.py` 中替换为 OpenCV 摄像头采集和条纹识别算法。

## 功能亮点

- 深色科研仪器风格控制台界面，适配 16:9 答辩投影与笔记本演示。
- CSS 模拟迈克尔逊干涉圆形条纹视频流，并叠加中心十字线、ROI、检测圆环与扫描线。
- Start / Pause / Reset / Export Report 交互逻辑。
- 优先通过 WebSocket 接入 Python 后端实时数据，地址为 `ws://127.0.0.1:8000/ws/michelson`。
- 后端未启动或连接失败时，前端自动进入 `Backend Offline · Demo Mode`，继续使用本地模拟数据演示 UI。
- 后端连接成功时，前端显示 `Backend Online · Live Data`，并使用后端推送数据更新条纹计数、位移、FPS、置信度、对比度、中心偏移、稳定性、曝光、状态、强度曲线和计数/位移图表。
- 条纹计数 N 动态变化，并根据 `Δd = Nλ / 2` 实时计算微小位移；当 λ 使用 nm、Δd 使用 μm 时，计算公式为 `Δd(μm) = N × λ(nm) / 2 / 1000`。
- Recharts 动态展示归一化光强曲线与条纹计数/位移曲线，并只保留最近 40 个点，避免长时间运行后图表卡顿。
- 模块化卡片展示实时测量结果、物理公式约束、AI 实验诊断和参数设置。

## 数据链路

```text
迈克尔逊实验仪 / 摄像头
→ Python + OpenCV 图像处理（当前先由后端模拟）
→ FastAPI WebSocket 后端
→ React 前端 Dashboard 实时显示
```

## 后端数据格式

后端每 0.2 秒向 `/ws/michelson` 推送一组 JSON 数据：

```json
{
  "fringeCount": 18,
  "wavelength": 632.8,
  "displacement": 5.695,
  "fps": 29.7,
  "confidence": 0.94,
  "contrast": 0.86,
  "centerOffset": 1.8,
  "stability": 93,
  "exposure": "Normal",
  "status": "Counting",
  "intensity": 0.72,
  "timestamp": 1710000000000
}
```

字段说明：

- `fringeCount`：条纹计数 N。
- `wavelength`：激光波长，默认 632.8 nm。
- `displacement`：微小位移 Δd，单位 μm，由 `N × λ / 2 / 1000` 自动计算。
- `fps`：摄像头帧率。
- `confidence`：识别置信度。
- `contrast`：条纹对比度。
- `centerOffset`：中心偏移量，单位 px。
- `stability`：图像稳定性，百分比。
- `exposure`：曝光状态，当前模拟默认 `Normal`，接口预留 `Low` / `High`。
- `status`：识别状态，可为 `Stable` / `Tracking` / `Counting`。
- `intensity`：当前帧中心 ROI 区域归一化光强。
- `timestamp`：毫秒级时间戳。

## 本地运行

### 1. 启动后端 Python WebSocket 服务

```bash
cd backend
pip install -r requirements.txt
python server.py
```

后端默认监听：

```text
ws://127.0.0.1:8000/ws/michelson
```

### 2. 启动前端 Vite 服务

在项目根目录运行：

```bash
npm install
npm run dev
```

### 3. 打开浏览器

访问：

```text
http://localhost:5173/
```

点击 `Start Capture` 或顶部的 `开始实验` 后，前端会优先连接 Python WebSocket 后端。连接成功后可观察 Dashboard 顶部出现 `Backend Online · Live Data`，各项实时数据和底部两张图表会随 WebSocket 推送刷新。

## Demo Mode 兜底

如果不启动后端，或 WebSocket 连接失败，前端不会崩溃，而是自动显示：

```text
Backend Offline · Demo Mode
```

此时 Dashboard 会继续使用前端本地模拟数据，仍可完整演示 UI、交互和图表变化。

## 生产构建

```bash
npm run build
```

## 后续接入真实摄像头建议

后续只需要重点替换 `backend/server.py` 中的 `MichelsonSimulator.next_sample()` 数据源：

1. 使用 OpenCV 打开摄像头或采集卡视频流。
2. 在中心 ROI 内计算归一化光强 `intensity`。
3. 通过条纹检测 / 亮暗周期识别算法更新 `fringeCount`。
4. 保持 WebSocket JSON 字段不变，前端无需重做即可显示真实实验数据。
