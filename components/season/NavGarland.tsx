const SPAN = 168;
const DROP = 13;
const COLORS = ["#d81f3a", "#f2bd4b", "#2f9a62", "#fff3d6"];
/** Telin x noktasındaki sarkması (parabol). */
const sag = (x: number) => 2 + 4 * DROP * (x / SPAN) * (1 - x / SPAN);

const BULBS = Array.from({ length: 8 }, (_, i) => {
  const x = (i + 0.5) * (SPAN / 8);
  return { x, y: sag(x), color: COLORS[i % COLORS.length] };
});
const NEEDLES = Array.from({ length: 84 }, (_, i) => {
  const x = (i + 0.5) * (SPAN / 84);
  const lean = ((i * 37) % 11) - 5;
  const length = 4 + ((i * 53) % 4);
  return `M${x.toFixed(1)} ${sag(x).toFixed(1)}l${lean} ${i % 2 ? length : -length / 2}`;
}).join("");

function Strip({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  return (
    <svg className={`absolute inset-0 h-full w-full ${className ?? ""}`}>
      <defs>
        <pattern id={id} width={SPAN} height="34" patternUnits="userSpaceOnUse">{children}</pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Navbar altından sarkan çam dalı ve ışıklar. Yanıp sönme yalnızca opacity ile yapılır. */
export function NavGarland() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-0 top-full h-[34px] w-full overflow-hidden print:hidden">
      <Strip id="ny-garland">
        <path d={NEEDLES} stroke="#1f5c3c" strokeWidth="1.5" strokeLinecap="round" />
        <path d={`M0 2Q${SPAN / 2} ${2 + DROP * 2} ${SPAN} 2`} fill="none" stroke="#123f29" strokeWidth="2.4" />
        {BULBS.map(({ x, y, color }) => (
          <g key={x} transform={`translate(${x} ${y + 3})`}>
            <rect x="-1.6" y="-2" width="3.2" height="3.4" rx=".8" fill="#0d2f1e" />
            <path d="M0 1C3.6 2 3.8 6.500 0 10 -3.800 6.500 -3.600 2 0 1Z" fill={color} stroke="rgba(60,10,16,.28)" strokeWidth=".6" />
          </g>
        ))}
      </Strip>
      {[0, 1].map((group) => (
        <Strip key={group} id={`ny-garland-glow-${group}`} className={`ny-twinkle ny-twinkle-${group}`}>
          {BULBS.filter((_, i) => i % 2 === group).map(({ x, y, color }) => (
            <g key={x} transform={`translate(${x} ${y + 8.5})`}>
              <circle r="9" fill={color} opacity=".22" />
              <circle r="5.500" fill={color} opacity=".4" />
              <ellipse rx="1.600" ry="2.600" fill="#fff" opacity=".95" />
            </g>
          ))}
        </Strip>
      ))}
    </div>
  );
}
