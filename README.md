# Michelson AI Lab

“Michelson AI Lab / 迈克尔逊干涉智能测量与实验指导系统”是一个面向大学生物理实验竞赛展示场景的 React + TypeScript + Tailwind CSS 单页 Dashboard 原型。

## 功能亮点

- 深色科研仪器风格控制台界面，适配 16:9 答辩投影与笔记本演示。
- CSS 模拟迈克尔逊干涉圆形条纹视频流，并叠加中心十字线、ROI、检测圆环与扫描线。
- Start / Pause / Reset / Export Report 交互逻辑。
- 条纹计数 N 动态变化，并根据 `Δd = Nλ / 2` 实时计算微小位移。
- Recharts 动态展示归一化光强曲线与条纹计数/位移曲线。
- 模块化卡片展示实时测量结果、物理公式约束、AI 实验诊断和参数设置。

## 本地运行

```bash
npm install
npm run dev
```

## 生产构建

```bash
npm run build
```
