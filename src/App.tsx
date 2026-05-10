import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Aperture,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Clock3,
  Download,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Save,
  ScanLine,
  Settings2,
  Sparkles,
  Target,
  Waves,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type ExperimentMode = '微小位移测量' | '激光波长测量';
type RecognitionStatus = 'Stable' | 'Tracking' | 'Counting';
type ExposureStatus = 'Normal' | 'Low' | 'High';
type BackendConnectionStatus = 'idle' | 'connecting' | 'online' | 'offline';

type SignalPoint = {
  time: string;
  intensity: number;
  count: number;
  displacement: number;
};

type BackendMichelsonData = {
  fringeCount: number;
  wavelength: number;
  displacement: number;
  fps: number;
  confidence: number;
  contrast: number;
  centerOffset: number;
  stability: number;
  exposure: ExposureStatus;
  status: RecognitionStatus;
  intensity: number;
  timestamp: number;
};

type LabMetrics = Omit<BackendMichelsonData, 'timestamp'>;

const initialMetrics: LabMetrics = {
  fringeCount: 0,
  wavelength: 632.8,
  displacement: 0,
  fps: 30,
  confidence: 0.92,
  contrast: 0.86,
  centerOffset: 1.8,
  stability: 94,
  exposure: 'Normal',
  status: 'Stable',
  intensity: 0.5,
};

const BACKEND_WS_URL = 'ws://127.0.0.1:8000/ws/michelson';
const MAX_SERIES_POINTS = 40;

const buildInitialSeries = (): SignalPoint[] =>
  Array.from({ length: 28 }, (_, index) => {
    const angle = index / 2.3;
    const count = Math.max(0, Math.floor(index / 7));
    return {
      time: `${index}s`,
      intensity: Number((0.5 + Math.sin(angle) * 0.28 + Math.sin(angle * 2.1) * 0.05).toFixed(2)),
      count,
      displacement: Number(((count * initialMetrics.wavelength) / 2 / 1000).toFixed(3)),
    };
  });

function cn(...classes: Array<string | false | undefined>) {
  return classes.filter(Boolean).join(' ');
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function StatusPill({ label, tone = 'cyan' }: { label: string; tone?: 'cyan' | 'emerald' | 'violet' | 'amber' }) {
  const toneClass = {
    cyan: 'border-cyan-300/25 bg-cyan-400/10 text-cyan-100',
    emerald: 'border-emerald-300/25 bg-emerald-400/10 text-emerald-100',
    violet: 'border-violet-300/25 bg-violet-400/10 text-violet-100',
    amber: 'border-amber-300/25 bg-amber-400/10 text-amber-100',
  }[tone];

  return (
    <span className={cn('status-pill', toneClass)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current shadow-[0_0_12px_currentColor]" />
      {label}
    </span>
  );
}

function TopStatusBar({
  mode,
  running,
  currentTime,
  onToggleRun,
  onExport,
  backendStatus,
}: {
  mode: ExperimentMode;
  running: boolean;
  currentTime: Date;
  backendStatus: BackendConnectionStatus;
  onToggleRun: () => void;
  onExport: () => void;
}) {
  return (
    <header className="glass-panel sticky top-4 z-30 mb-5 rounded-3xl px-5 py-4">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/30 bg-cyan-400/10 shadow-glow">
            <Aperture className="h-6 w-6 text-cyan-200" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-white">Michelson AI Lab</h1>
              <StatusPill label={mode} tone="violet" />
            </div>
            <p className="mt-1 text-sm text-slate-400">迈克尔逊干涉智能测量与实验指导系统</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-start gap-3 xl:justify-end">
          <StatusPill
            label={backendStatus === 'online' ? 'Backend Online · Live Data' : backendStatus === 'connecting' ? 'Backend Connecting' : 'Backend Offline · Demo Mode'}
            tone={backendStatus === 'online' ? 'emerald' : backendStatus === 'connecting' ? 'cyan' : 'amber'}
          />
          <StatusPill label={backendStatus === 'online' ? 'WebSocket Stream' : 'Local Simulator'} tone={backendStatus === 'online' ? 'cyan' : 'violet'} />
          <StatusPill label="Algorithm Ready" tone="cyan" />
          <StatusPill label="Experiment Stable" tone="emerald" />
          <div className="status-pill min-w-28 justify-center font-mono text-slate-200">
            <Clock3 className="h-3.5 w-3.5 text-cyan-200" />
            {formatTime(currentTime)}
          </div>
          <button className={running ? 'danger-button' : 'primary-button'} onClick={onToggleRun}>
            {running ? <Pause className="mr-2 inline h-4 w-4" /> : <Play className="mr-2 inline h-4 w-4" />}
            {running ? '暂停实验' : '开始实验'}
          </button>
          <button className="instrument-button" onClick={onExport}>
            <Download className="mr-2 inline h-4 w-4" />
            导出报告
          </button>
        </div>
      </div>
    </header>
  );
}

function InterferenceViewer({ metrics, running }: { metrics: LabMetrics; running: boolean }) {
  return (
    <section className="glass-panel relative overflow-hidden rounded-3xl p-5 shadow-glow">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Real-time Interference Frame</h2>
          <p className="text-sm text-slate-400">摄像头图像流 · AI 圆环检测 / ROI 跟踪</p>
        </div>
        <StatusPill label={metrics.status} tone={metrics.status === 'Counting' ? 'amber' : 'cyan'} />
      </div>

      <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-cyan-200/15 bg-slate-950">
        <div className={cn('interference-pattern absolute inset-0 transition duration-700', running && 'animate-slow-pulse')} />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.055)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.055)_1px,transparent_1px)] bg-[size:28px_28px]" />
        <div className="absolute left-1/2 top-0 h-full w-px bg-cyan-200/45 shadow-[0_0_18px_rgba(103,232,249,0.65)]" />
        <div className="absolute left-0 top-1/2 h-px w-full bg-cyan-200/45 shadow-[0_0_18px_rgba(103,232,249,0.65)]" />
        <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-100 bg-cyan-200/20" />
        <div className="absolute left-[20%] top-[17%] h-[66%] w-[60%] rounded-[2rem] border border-violet-300/60 shadow-violet" />
        <div className="absolute left-[28%] top-[22%] h-[55%] w-[44%] rounded-full border border-cyan-200/40" />
        <div className="absolute left-[34%] top-[31%] h-[38%] w-[32%] rounded-full border border-cyan-200/30" />
        <div className="absolute left-8 top-8 rounded-2xl border border-slate-600/70 bg-slate-950/65 px-3 py-2 text-xs text-slate-200 backdrop-blur">
          <ScanLine className="mr-2 inline h-3.5 w-3.5 text-cyan-200" /> ROI 640×420 · Center Lock
        </div>
        <div className="absolute bottom-7 left-8 right-8 h-16 overflow-hidden rounded-2xl border border-cyan-300/20 bg-slate-950/40">
          <div className={cn('h-1/3 w-full bg-cyan-300/20 blur-sm', running && 'animate-scan')} />
          <div className="px-4 py-3 font-mono text-xs text-cyan-100/90">
            AI_DETECT · intensity={metrics.intensity.toFixed(2)} · offset={metrics.centerOffset.toFixed(1)}px · confidence={(metrics.confidence * 100).toFixed(1)}%
          </div>
        </div>
      </div>
    </section>
  );
}

function OperationPanel({ onStart, onReset, running }: { onStart: () => void; onReset: () => void; running: boolean }) {
  return (
    <div className="glass-panel rounded-3xl p-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button className="primary-button" onClick={onStart}>
          <Camera className="mr-2 inline h-4 w-4" />
          {running ? 'Pause Capture' : 'Start Capture'}
        </button>
        <button className="instrument-button" onClick={onReset}>
          <RotateCcw className="mr-2 inline h-4 w-4" />
          Reset Counter
        </button>
        <button className="instrument-button">
          <Target className="mr-2 inline h-4 w-4" />
          Calibrate Center
        </button>
        <button className="instrument-button">
          <Save className="mr-2 inline h-4 w-4" />
          Save Frame
        </button>
      </div>
    </div>
  );
}

function QualityMetrics({ metrics }: { metrics: LabMetrics }) {
  const items = [
    ['Contrast', metrics.contrast.toFixed(2), 'text-cyan-100'],
    ['Center Offset', `${metrics.centerOffset.toFixed(1)} px`, 'text-violet-100'],
    ['Stability', `${metrics.stability.toFixed(0)}%`, 'text-emerald-100'],
    ['Exposure', metrics.exposure, 'text-slate-100'],
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([label, value, color]) => (
        <div className="metric-card" key={label}>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
          <p className={cn('mt-2 text-2xl font-semibold', color)}>{value}</p>
        </div>
      ))}
    </div>
  );
}

function ResultCards({ metrics }: { metrics: LabMetrics }) {
  const resultItems = [
    { label: '条纹计数 N', value: metrics.fringeCount.toString(), unit: 'fringes', icon: Waves },
    { label: '激光波长 λ', value: metrics.wavelength.toFixed(1), unit: 'nm', icon: Sparkles },
    { label: '微小位移 Δd', value: metrics.displacement.toFixed(3), unit: 'µm', icon: Gauge },
    { label: '当前帧率 FPS', value: metrics.fps.toFixed(1), unit: 'fps', icon: Activity },
    { label: 'Confidence', value: `${(metrics.confidence * 100).toFixed(1)}`, unit: '%', icon: BrainCircuit },
  ];

  return (
    <section className="glass-panel rounded-3xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">实时测量结果</h2>
        <StatusPill label="Live Fusion" tone="cyan" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        {resultItems.map(({ label, value, unit, icon: Icon }, index) => (
          <div className={cn('metric-card', index === 0 && 'sm:col-span-2 xl:col-span-1 2xl:col-span-2')} key={label}>
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">{label}</span>
              <Icon className="h-4 w-4 text-cyan-200" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className={cn('font-mono font-semibold tracking-tight text-white', index === 0 ? 'text-5xl' : 'text-3xl')}>
                {value}
              </span>
              <span className="text-sm text-slate-500">{unit}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FormulaCard() {
  return (
    <section className="glass-panel rounded-3xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">物理公式约束</h2>
        <StatusPill label="Physics-Guided AI" tone="violet" />
      </div>
      <div className="space-y-3 rounded-2xl border border-violet-300/20 bg-violet-400/10 p-5 font-mono text-lg text-violet-50">
        <p>2Δd = Nλ</p>
        <p>Δd = Nλ / 2</p>
        <p>λ = 2Δd / N</p>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-400">
        AI 只负责识别条纹计数 N，最终结果由迈克尔逊干涉物理模型计算，实现“数据驱动识别 + 物理约束求解”。
      </p>
    </section>
  );
}

function DiagnosticCard({ metrics, running }: { metrics: LabMetrics; running: boolean }) {
  const advice = useMemo(
    () => [
      metrics.contrast > 0.78 ? '条纹对比度良好，可开始测量' : '建议调节光路以提升条纹对比度',
      metrics.centerOffset < 2.5 ? '当前中心偏移较小' : '建议重新校准条纹中心',
      running ? '建议缓慢转动微调旋钮，保持连续计数' : '采集暂停，可检查光路与样品台状态',
      metrics.stability > 90 ? '未检测到明显振动' : '环境振动略高，建议等待稳定',
    ],
    [metrics.contrast, metrics.centerOffset, metrics.stability, running],
  );

  return (
    <section className="glass-panel rounded-3xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">实验诊断</h2>
        <StatusPill label="AI Assistant" tone="emerald" />
      </div>
      <div className="space-y-3">
        {advice.map((item) => (
          <div className="flex gap-3 rounded-2xl border border-slate-700/60 bg-slate-950/35 p-3 text-sm text-slate-300" key={item}>
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ParameterCard({ mode, setMode }: { mode: ExperimentMode; setMode: (mode: ExperimentMode) => void }) {
  return (
    <section className="glass-panel rounded-3xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">实验参数设置</h2>
        <Settings2 className="h-4 w-4 text-cyan-200" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <label className="space-y-2 text-sm text-slate-400">
          实验模式
          <select className="input-shell" value={mode} onChange={(event) => setMode(event.target.value as ExperimentMode)}>
            <option>微小位移测量</option>
            <option>激光波长测量</option>
          </select>
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          激光波长
          <input className="input-shell" defaultValue="632.8 nm" />
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          采样帧率
          <input className="input-shell" defaultValue="30 FPS" />
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          计数阈值
          <input className="input-shell" defaultValue="0.65" />
        </label>
        <label className="space-y-2 text-sm text-slate-400 sm:col-span-2 xl:col-span-1 2xl:col-span-2">
          平滑窗口
          <input className="input-shell" defaultValue="5 frames" />
        </label>
      </div>
    </section>
  );
}

function ChartPanel({ data }: { data: SignalPoint[] }) {
  return (
    <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <div className="glass-panel rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">条纹强度随时间变化</h2>
          <StatusPill label="Normalized I(t)" tone="cyan" />
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 16, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="intensity" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.12)" vertical={false} />
              <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 1]} tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#020617', border: '1px solid rgba(34,211,238,.25)', borderRadius: 14 }} />
              <Area type="monotone" dataKey="intensity" stroke="#67e8f9" strokeWidth={2} fill="url(#intensity)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">条纹计数 / 位移计算过程</h2>
          <StatusPill label="N → Δd" tone="violet" />
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 18, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148, 163, 184, 0.12)" vertical={false} />
              <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis yAxisId="left" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#020617', border: '1px solid rgba(139,92,246,.3)', borderRadius: 14 }} />
              <Line yAxisId="left" type="stepAfter" dataKey="count" name="N" stroke="#a78bfa" strokeWidth={2.4} dot={false} />
              <Line yAxisId="right" type="monotone" dataKey="displacement" name="Δd(µm)" stroke="#34d399" strokeWidth={2.4} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}

function Toast({ visible }: { visible: boolean }) {
  return (
    <div
      className={cn(
        'fixed right-6 top-24 z-50 rounded-2xl border border-emerald-300/25 bg-slate-950/85 px-5 py-4 text-sm text-emerald-100 shadow-glow backdrop-blur transition duration-300',
        visible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0 pointer-events-none',
      )}
    >
      <Download className="mr-2 inline h-4 w-4" />
      实验报告已生成
    </div>
  );
}

export default function App() {
  const wsRef = useRef<WebSocket | null>(null);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<ExperimentMode>('微小位移测量');
  const [metrics, setMetrics] = useState<LabMetrics>(initialMetrics);
  const [series, setSeries] = useState<SignalPoint[]>(buildInitialSeries);
  const [tick, setTick] = useState(28);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [toastVisible, setToastVisible] = useState(false);
  const [backendStatus, setBackendStatus] = useState<BackendConnectionStatus>('idle');

  useEffect(() => {
    const clock = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    if (!running) {
      wsRef.current?.close(1000, 'Capture paused');
      wsRef.current = null;
      setBackendStatus((status) => (status === 'online' || status === 'connecting' ? 'idle' : status));
      return undefined;
    }

    const socket = new WebSocket(BACKEND_WS_URL);
    let intentionallyClosed = false;
    wsRef.current = socket;
    setBackendStatus('connecting');

    socket.onopen = () => {
      console.info('[Michelson WS] connected:', BACKEND_WS_URL);
      setBackendStatus('online');
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as BackendMichelsonData;
        setMetrics({
          fringeCount: data.fringeCount,
          wavelength: data.wavelength,
          displacement: data.displacement,
          fps: data.fps,
          confidence: data.confidence,
          contrast: data.contrast,
          centerOffset: data.centerOffset,
          stability: data.stability,
          exposure: data.exposure,
          status: data.status,
          intensity: data.intensity,
        });
        setSeries((previous) => [
          ...previous.slice(-(MAX_SERIES_POINTS - 1)),
          {
            time: new Date(data.timestamp).toLocaleTimeString(),
            intensity: data.intensity,
            count: data.fringeCount,
            displacement: data.displacement,
          },
        ]);
      } catch (error) {
        console.error('[Michelson WS] invalid message:', error, event.data);
      }
    };

    socket.onerror = (event) => {
      console.error('[Michelson WS] error:', event);
      setBackendStatus('offline');
    };

    socket.onclose = (event) => {
      console.info('[Michelson WS] disconnected:', event.code, event.reason || 'no reason');
      if (wsRef.current === socket) {
        wsRef.current = null;
      }
      if (!intentionallyClosed) {
        setBackendStatus((status) => (status === 'online' || status === 'connecting' ? 'offline' : status));
      }
    };

    return () => {
      intentionallyClosed = true;
      socket.close(1000, 'Component cleanup');
      if (wsRef.current === socket) {
        wsRef.current = null;
      }
    };
  }, [running]);

  useEffect(() => {
    if (!running || backendStatus === 'online') return undefined;

    const interval = window.setInterval(() => {
      setTick((value) => value + 1);
      setMetrics((previous) => {
        const shouldCount = Math.random() > 0.54;
        const nextCount = previous.fringeCount + (shouldCount ? 1 : 0);
        const angle = (tick + 1) / 2.15;
        return {
          ...previous,
          fringeCount: nextCount,
          displacement: Number(((nextCount * previous.wavelength) / 2 / 1000).toFixed(3)),
          fps: Number((28 + Math.random() * 3).toFixed(1)),
          confidence: Number((0.9 + Math.random() * 0.08).toFixed(3)),
          contrast: Number((0.8 + Math.random() * 0.12).toFixed(2)),
          centerOffset: Number((1.2 + Math.random() * 1.6).toFixed(1)),
          stability: Number((90 + Math.random() * 7).toFixed(0)),
          exposure: 'Normal',
          status: shouldCount ? 'Counting' : Math.random() > 0.5 ? 'Tracking' : 'Stable',
          intensity: Number(Math.max(0.08, Math.min(0.98, 0.52 + Math.sin(angle) * 0.31 + Math.sin(angle * 2.3) * 0.06)).toFixed(2)),
        };
      });
    }, 900);

    return () => window.clearInterval(interval);
  }, [backendStatus, running, tick]);

  useEffect(() => {
    if (!running || backendStatus === 'online') return;

    setSeries((previous) => {
      const point: SignalPoint = {
        time: `${tick}s`,
        intensity: metrics.intensity,
        count: metrics.fringeCount,
        displacement: metrics.displacement,
      };
      return [...previous.slice(-(MAX_SERIES_POINTS - 1)), point];
    });
  }, [backendStatus, metrics.displacement, metrics.fringeCount, metrics.intensity, running, tick]);

  const resetCounter = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'reset' }));
      console.info('[Michelson WS] reset requested');
    }
    setMetrics((previous) => ({ ...previous, fringeCount: 0, displacement: 0, status: 'Stable', intensity: 0.5 }));
    setSeries(buildInitialSeries());
    setTick(28);
  };

  const exportReport = () => {
    setToastVisible(true);
    window.setTimeout(() => setToastVisible(false), 2400);
  };

  return (
    <main className="min-h-screen px-4 py-4 text-slate-100 sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(56,189,248,0.08),transparent_34%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[auto,56px_56px,56px_56px]" />
      <Toast visible={toastVisible} />
      <div className="relative mx-auto max-w-[1720px]">
        <TopStatusBar
          mode={mode}
          running={running}
          currentTime={currentTime}
          backendStatus={backendStatus}
          onToggleRun={() => setRunning((value) => !value)}
          onExport={exportReport}
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(420px,0.85fr)]">
          <div className="space-y-5">
            <InterferenceViewer metrics={metrics} running={running} />
            <OperationPanel onStart={() => setRunning((value) => !value)} onReset={resetCounter} running={running} />
            <QualityMetrics metrics={metrics} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-1">
            <ResultCards metrics={metrics} />
            <FormulaCard />
            <DiagnosticCard metrics={metrics} running={running} />
            <ParameterCard mode={mode} setMode={setMode} />
          </div>
        </div>

        <div className="mt-5">
          <ChartPanel data={series} />
        </div>
      </div>
    </main>
  );
}
