import { useEffect, useState } from 'react';

export function StatusPill({ status }: { status: 'verde' | 'amarelo' | 'vermelho' | 'sem-dados' }) {
  const map = {
    verde: { bg: 'bg-emerald-100 text-emerald-800 border-emerald-300', dot: 'bg-emerald-500', label: 'No azul' },
    amarelo: { bg: 'bg-amber-100 text-amber-800 border-amber-300', dot: 'bg-amber-500', label: 'Atenção' },
    vermelho: { bg: 'bg-red-100 text-red-800 border-red-300', dot: 'bg-red-500', label: 'Alerta' },
    'sem-dados': { bg: 'bg-slate-100 text-slate-600 border-slate-300', dot: 'bg-slate-400', label: 'Sem dados' },
  } as const;
  const m = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${m.bg}`}>
      <span className={`h-2 w-2 rounded-full ${m.dot} ${status === 'vermelho' ? 'anim-pulsar' : ''}`} />
      {m.label}
    </span>
  );
}

export function statusColor(status: 'verde' | 'amarelo' | 'vermelho' | 'sem-dados'): string {
  if (status === 'verde') return '#10b981';
  if (status === 'amarelo') return '#f59e0b';
  if (status === 'vermelho') return '#dc2626';
  return '#94a3b8';
}

export function statusText(status: 'verde' | 'amarelo' | 'vermelho' | 'sem-dados'): string {
  if (status === 'verde') return 'No azul';
  if (status === 'amarelo') return 'Atenção';
  if (status === 'vermelho') return 'Alerta';
  return 'Sem dados';
}

function polar(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  // sweep 0: do leste ao oeste passando pelo TOPO (o semicírculo do medidor).
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 0 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

/**
 * Medidor de saúde do MEI: semicírculo com zonas verde/âmbar/vermelho,
 * agulha animada e contagem progressiva da nota. O anel de órbita ao redor
 * dá a sensação de instrumento vivo, não de gráfico estático.
 */
export function HealthGauge({ nota, status }: { nota: number | null; status: 'verde' | 'amarelo' | 'vermelho' | 'sem-dados' }) {
  const [display, setDisplay] = useState(0);
  const target = nota ?? 0;
  useEffect(() => {
    const start = performance.now();
    const duration = 1100;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const cx = 160;
  const cy = 150;
  const r = 118;
  // 0 → 180° (esquerda), 100 → 0° (direita). Nota 55 → 81°, nota 85 → 27°.
  // A agulha é desenhada apontando para o leste; rotate(-angle) a leva ao
  // ângulo matemático correspondente (CSS gira no sentido horário).
  const angle = 180 - (target / 100) * 180;
  const color = statusColor(status);
  const orbitDots = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => polar(cx, cy, 142, deg));

  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <svg viewBox="0 0 320 185" className="w-full" role="img" aria-label={`Nota de saúde ${nota ?? 'sem dados'} de 100`}>
        <defs>
          <radialGradient id="gaugeGlow" cx="50%" cy="85%" r="65%">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gaugeGreen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <ellipse cx={cx} cy={cy} rx={150} ry={120} fill="url(#gaugeGlow)" />
        <g className="anim-girar-lento" style={{ transformOrigin: '160px 150px' }}>
          {orbitDots.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={i % 2 === 0 ? 2.2 : 1.4} fill={i % 3 === 0 ? '#10b981' : '#1d4ed8'} opacity={0.55} />
          ))}
        </g>
        {/* Trilha de fundo */}
        <path d={arcPath(cx, cy, r, 0, 180)} fill="none" stroke="#dbeafe" strokeWidth={16} strokeLinecap="round" />
        {/* Zonas */}
        <path d={arcPath(cx, cy, r, 0, 27)} fill="none" stroke="#10b981" strokeWidth={16} strokeLinecap="round" opacity={0.9} />
        <path d={arcPath(cx, cy, r, 27, 81)} fill="none" stroke="#f59e0b" strokeWidth={16} opacity={0.9} />
        <path d={arcPath(cx, cy, r, 81, 180)} fill="none" stroke="#dc2626" strokeWidth={16} strokeLinecap="round" opacity={0.9} />
        {/* Agulha */}
        {nota !== null && (
          <g className="aguilha" style={{ transform: `rotate(${-angle}deg)`, transformOrigin: '160px 150px' }}>
            <line x1={cx} y1={cy} x2={cx + 96} y2={cy} stroke="#1e3a8a" strokeWidth={4} strokeLinecap="round" />
            <circle cx={cx + 96} cy={cy} r={5} fill="#1e3a8a" />
          </g>
        )}
        <circle cx={cx} cy={cy} r={12} fill="#1e3a8a" />
        <circle cx={cx} cy={cy} r={5} fill="#ffffff" />
        {/* Marcadores */}
        {[0, 25, 50, 75, 100].map((v) => {
          const p = polar(cx, cy, r + 20, 180 - v * 1.8);
          return (
            <text key={v} x={p.x} y={p.y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#64748b">
              {v}
            </text>
          );
        })}
        <text x={cx} y={cy - 34} textAnchor="middle" fontSize={46} fontWeight={800} fill="#1e3a8a" fontFamily="Plus Jakarta Sans, sans-serif">
          {nota === null ? '—' : display}
        </text>
        <text x={cx} y={cy - 12} textAnchor="middle" fontSize={12} fontWeight={600} fill="#64748b">
          de 100
        </text>
      </svg>
      <div className="relative -mt-6 text-center">
        <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold text-white shadow-lg ${status === 'verde' ? 'bg-emerald-500' : status === 'amarelo' ? 'bg-amber-500' : status === 'vermelho' ? 'bg-red-500' : 'bg-slate-400'} ${status === 'verde' ? 'anim-brilho' : ''}`}>
          <span className="h-2 w-2 rounded-full bg-white" />
          {statusText(status)}
        </span>
      </div>
    </div>
  );
}
