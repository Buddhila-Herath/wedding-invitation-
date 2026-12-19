import type { WeddingStyle } from "@/lib/wedding/style";

const accent = "var(--w-accent, #b89546)";
const soft = "var(--w-accent-soft, #d9c9a0)";
const around = (count: number) => Array.from({ length: count }, (_, index) => index);

const mid = `color-mix(in srgb, ${accent} 55%, white)`;
const pale = `color-mix(in srgb, ${accent} 20%, white)`;
const petal = "M0 0 C -10 -4 -17 -18 -11 -27 C -7 -33 -2 -31 0 -27 C 2 -31 7 -33 11 -27 C 17 -18 10 -4 0 0Z";

/** Three layers of petals, veins and a seeded centre, drawn at radius 30 and scaled. */
function Flower({ x, y, r, petals = 6 }: { x: number; y: number; r: number; petals?: number }) {
  const ring = (scale: number, fill: string, turn: number) => around(petals).map((i) => (
    <g key={`${scale}-${i}`} transform={`rotate(${(360 / petals) * i + turn}) scale(${scale})`}>
      <path d={petal} fill={fill} stroke={accent} strokeWidth="0.5" />
      <path d="M0 -3 Q 1 -14 0 -23 M0 -6 Q -4 -13 -6 -20 M0 -6 Q 4 -13 6 -20" fill="none" stroke={accent} strokeWidth="0.35" opacity="0.5" />
    </g>
  ));
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 30})`}>
      {ring(1.08, pale, 0)}
      {ring(0.76, soft, 180 / petals)}
      {ring(0.48, mid, 0)}
      <circle r="5" fill={accent} />
      {around(9).map((i) => <circle key={i} cx={Math.round(Math.cos(i * 0.7) * 7500) / 1000} cy={Math.round(Math.sin(i * 0.7) * 7500) / 1000} r="1.1" fill={accent} />)}
    </g>
  );
}

const leaf = "M0 0 C 6 -8 18 -9 28 0 C 18 9 6 8 0 0Z";

function Branch({ length, flip = false }: { length: number; flip?: boolean }) {
  return (
    <g transform={flip ? "scale(-1 1)" : undefined}>
      <path d={`M0 0 Q ${length * 0.2} ${length * 0.5} ${length * 0.55} ${length}`} fill="none" stroke={accent} strokeWidth="1.1" />
      {around(9).map((i) => {
        const t = (i + 1) / 10;
        const x = length * (0.4 * t + 0.15 * t * t);
        const y = length * (t * (1 - t) + t * t);
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${i % 2 ? 8 : 112}) scale(${1 - t * 0.45})`}>
            <path d={leaf} fill={i % 3 === 0 ? mid : i % 3 === 1 ? soft : pale} stroke={accent} strokeWidth="0.5" />
            <path d="M2 0 H24 M8 0 L13 -4 M8 0 L13 4 M15 0 L20 -3 M15 0 L20 3" fill="none" stroke={accent} strokeWidth="0.35" opacity="0.6" />
          </g>
        );
      })}
      {around(6).map((i) => <circle key={`berry-${i}`} cx={length * 0.46 + (i % 3) * 7} cy={length * 0.8 + Math.floor(i / 3) * 8} r="2.2" fill={mid} />)}
    </g>
  );
}

function Art({ kind }: { kind: NonNullable<WeddingStyle["ornament"]> }) {
  if (kind === "floral") return (
    <svg viewBox="0 0 150 150" preserveAspectRatio="xMinYMin meet" className="h-full w-full">
      <Branch length={120} />
      <Flower x={34} y={30} r={32} />
      <Flower x={80} y={20} r={18} petals={5} />
      <Flower x={20} y={76} r={16} petals={5} />
    </svg>
  );
  if (kind === "leaves") return (
    <svg viewBox="0 0 150 150" preserveAspectRatio="xMinYMin meet" className="h-full w-full">
      <Branch length={140} />
      <g transform="rotate(-48)"><Branch length={110} /></g>
    </svg>
  );
  if (kind === "lotus") return (
    <svg viewBox="0 0 150 150" preserveAspectRatio="xMinYMin meet" className="h-full w-full">
      <g transform="translate(0 150) scale(1 -1)">
      {[-70, -45, -20, 5].map((angle) => <path key={angle} d="M0 0 C -16 -26 -10 -50 0 -66 C 10 -50 16 -26 0 0Z" fill={soft} stroke={accent} strokeWidth="1" transform={`translate(18 132) rotate(${angle + 45})`} />)}
      <path d="M0 150 H150 M0 0 V150" stroke={accent} strokeWidth="3" />
      {around(9).map((i) => <circle key={i} cx={16 * i + 12} cy="141" r="2.5" fill={accent} />)}
      </g>
    </svg>
  );
  if (kind === "stars") return (
    <svg viewBox="0 0 150 150" preserveAspectRatio="xMinYMin meet" className="h-full w-full">
      {[[22, 24, 9], [58, 14, 5], [16, 64, 6], [44, 48, 4], [86, 26, 3.5], [26, 100, 3.5], [70, 56, 2.5]].map(([x, y, r]) => (
        <path key={`${x}${y}`} d={`M${x} ${y - r * 2} Q${x} ${y} ${x + r * 2} ${y} Q${x} ${y} ${x} ${y + r * 2} Q${x} ${y} ${x - r * 2} ${y} Q${x} ${y} ${x} ${y - r * 2}Z`} fill={x === 22 ? accent : mid} />
      ))}
      <path d="M0 4 Q60 10 120 0" stroke={pale} strokeWidth="1" fill="none" />
    </svg>
  );
  if (kind === "frame") return (
    <svg viewBox="0 0 150 150" preserveAspectRatio="xMinYMin meet" className="h-full w-full" fill="none" stroke={accent}>
      <path d="M10 140 V10 H140" strokeWidth="1.2" />
      <path d="M18 120 V18 H120" strokeWidth="0.6" />
      <rect x="6" y="6" width="8" height="8" fill={accent} stroke="none" transform="rotate(45 10 10)" />
      <path d="M30 18 H60 M18 30 V60" strokeWidth="2.5" />
    </svg>
  );
  return (
    <svg viewBox="0 0 150 150" preserveAspectRatio="xMinYMin meet" className="h-full w-full" fill="none" stroke={accent}>
      {[8, 18, 28].map((inset) => <path key={inset} d={`M${inset} 140 V${inset + 22} L${inset + 22} ${inset} H140`} strokeWidth={inset === 18 ? 2 : 0.8} />)}
      {around(5).map((i) => <path key={i} d={`M8 8 L${70 - i * 3} ${12 + i * 14}`} strokeWidth="0.6" />)}
    </svg>
  );
}

/** Decoration for a positioned parent. It never blocks clicks. */
export default function Ornament({ kind, size = "clamp(90px, 22vw, 220px)" }: { kind?: WeddingStyle["ornament"]; size?: string }) {
  if (!kind || kind === "none") return null;
  if (kind === "arch") return (
    <svg aria-hidden="true" viewBox="0 0 100 180" preserveAspectRatio="none" className="pointer-events-none absolute inset-[4%] h-[92%] w-[92%]" fill="none" stroke={accent}>
      <path d="M6 178 V56 C6 -14 94 -14 94 56 V178" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <path d="M10 178 V57 C10 -8 90 -8 90 57 V178" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
  return (
    <>
      {["top-0 left-0", "bottom-0 right-0 rotate-180"].map((corner) => (
        <div aria-hidden="true" key={corner} className={`pointer-events-none absolute ${corner}`} style={{ width: size, height: size }}>
          <Art kind={kind} />
        </div>
      ))}
    </>
  );
}
