"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { TreeOrnament } from "@/app/actions/season";
import { drawTree } from "./draw-tree";
import { TREE, halfWidth, placeOrnaments, seeded, type Slot } from "./tree-layout";

const VIEW_BOX = `0 0 ${TREE.width} ${TREE.height}`;
const BAUBLES = ["red", "gold", "pearl", "wine"] as const;
const LIGHT_COLORS = ["#ffe1a0", "#ffd27a", "#fff3d6"];

/** Üç ayrı ışık grubu; her biri tek katman olarak yanıp söner. */
const LIGHT_GROUPS = (() => {
  const rand = seeded(31);
  const groups: { x: number; y: number }[][] = [[], [], []];
  for (let i = 0; i < 96; i++) {
    const y = TREE.top + 40 + Math.sqrt(rand()) * (TREE.base - TREE.top - 50);
    groups[i % 3].push({ x: TREE.cx + (rand() * 2 - 1) * halfWidth(y) * 0.95, y });
  }
  return groups;
})();

function Ornament({ label, isMe, index, slot, scale }: TreeOrnament & { index: number; slot: Slot; scale: number }) {
  // Uzun adlar şeride sığacak kadar küçülür.
  const fontSize = Math.min(16.5, 84 / (Math.max(label.length, 4) * 0.62));
  return (
    <g transform={`translate(${slot.x.toFixed(1)} ${slot.y.toFixed(1)}) scale(${scale.toFixed(2)})`}>
      <path d="M0-34V-25" stroke="#e3b34c" strokeWidth="1.6" />
      <circle r="24" fill={`url(#ny-ball-${isMe ? "gold" : BAUBLES[(index * 7 + (index >> 2)) % 4]})`} />
      <rect x="-5" y="-28" width="10" height="6" rx="1.500" fill="#d9a53a" />
      <ellipse cx="-8" cy="-14.500" rx="6" ry="3.200" fill="#fff" opacity=".6" transform="rotate(-32 -8 -14.500)" />
      <path
        d="M-46-9.500H46L41 0 46 9.500H-46L-41 0Z"
        fill={isMe ? "#ffd971" : "#fff8ec"}
        stroke={isMe ? "#8a5a00" : "rgba(74,10,20,.35)"}
        strokeWidth={isMe ? 1.8 : 0.8}
      />
      <text textAnchor="middle" y={fontSize * 0.35} fontSize={fontSize} fontWeight="700" fill="#4a0a14">{label}</text>
    </g>
  );
}

function Parcel({ x, y, w, h, ribbon }: { x: number; y: number; w: number; h: number; ribbon: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx="3" fill="#c79560" />
      <rect width={w} height={h * 0.16} fill="#b07f4c" />
      <rect x={w * 0.42} width={w * 0.15} height={h} fill={ribbon} />
      <path
        d={`M${w * 0.5} 0c-10-22-34-20-30-6 2 8 18 8 30 6 12 2 28 2 30-6 4-14-20-16-30 6Z`}
        fill={ribbon} stroke="rgba(40,4,10,.3)" strokeWidth="1.500"
      />
      <g transform={`translate(${w * 0.07} ${h * 0.52})`}>
        <rect width={w * 0.28} height={h * 0.34} fill="#fff8ec" />
        <path
          d={[0.12, 0.24, 0.32, 0.46, 0.6, 0.68, 0.84].map((p) => `M${w * 0.28 * p} ${h * 0.06}V${h * 0.28}`).join("")}
          stroke="#2b1210" strokeWidth="2"
        />
      </g>
    </g>
  );
}

/** Koli ve barkodlu hediyeler, yıldız, ışıklar ve isimli süslerle yılbaşı ağacı. */
export const NewYearTree = memo(function NewYearTree({ people }: { people: TreeOrnament[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const { scale, slots } = useMemo(() => placeOrnaments(people.length), [people.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ratio = 1.5;
    canvas.width = TREE.width * ratio;
    canvas.height = TREE.height * ratio;
    ctx.scale(ratio, ratio);
    drawTree(ctx);
  }, []);

  const layer = "absolute inset-0 h-full w-full";
  return (
    <div className="relative w-full" style={{ aspectRatio: `${TREE.width} / ${TREE.height}` }}>
      <div className="ny-tree absolute inset-0">
        <canvas ref={canvasRef} aria-hidden="true" className={layer} />

        {LIGHT_GROUPS.map((lights, group) => (
          <svg key={group} viewBox={VIEW_BOX} aria-hidden="true" className={`${layer} ny-twinkle ny-twinkle-${group} pointer-events-none`}>
            {lights.map(({ x, y }, i) => (
              <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} fill={LIGHT_COLORS[i % 3]}>
                <circle r="13" opacity=".16" />
                <circle r="7" opacity=".34" />
                <circle r="3" />
              </g>
            ))}
          </svg>
        ))}

        <svg viewBox={VIEW_BOX} className={layer} aria-hidden="true" onPointerLeave={() => setActive(null)}>
          <defs>
            {([
              ["red", "#ff7183", "#c4152f", "#6f0716"],
              ["gold", "#fff0b8", "#e0a934", "#8a5a0c"],
              ["pearl", "#ffffff", "#e9dfd2", "#a8937f"],
              ["wine", "#c65a72", "#7c1030", "#3a0414"],
            ] as const).map(([id, light, mid, dark]) => (
              <radialGradient key={id} id={`ny-ball-${id}`} cx=".34" cy=".28" r=".8">
                <stop offset="0" stopColor={light} />
                <stop offset=".45" stopColor={mid} />
                <stop offset="1" stopColor={dark} />
              </radialGradient>
            ))}
            <radialGradient id="ny-star-glow">
              <stop offset="0" stopColor="#ffe9a8" stopOpacity=".75" />
              <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx={TREE.cx} cy="86" r="86" fill="url(#ny-star-glow)" />
          <path d="M500 22 517 65 563 68 527 97 539 142 500 117 461 142 473 97 437 68 483 65Z" fill="#f4c04e" stroke="#fff0bf" strokeWidth="3" strokeLinejoin="round" />
          <path d="M500 22 500 117 461 142 473 97 437 68 483 65Z" fill="#fff" opacity=".22" />

          {people.map((person, i) => slots[i] && (
            <g key={i} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
              <Ornament {...person} index={i} slot={slots[i]} scale={scale} />
            </g>
          ))}
          {active !== null && people[active] && slots[active] && (
            <g className="pointer-events-none">
              <Ornament {...people[active]} index={active} slot={slots[active]} scale={Math.max(scale * 1.7, 1.5)} />
            </g>
          )}
        </svg>
      </div>

      <svg viewBox={VIEW_BOX} className={`${layer} pointer-events-none`} aria-hidden="true">
        <path d="M330 1036C400 1000 450 996 505 998s110 4 165 38Z" fill="#dfe6ef" />
        <Parcel x={258} y={930} w={150} h={104} ribbon="#a3122a" />
        <Parcel x={594} y={912} w={172} h={122} ribbon="#1f5c3c" />
        <Parcel x={392} y={958} w={112} h={82} ribbon="#d9a53a" />
        <Parcel x={712} y={972} w={96} h={70} ribbon="#a3122a" />
      </svg>

      {people.length > 0 && (
        <ul className="sr-only" aria-label="Yılbaşı ağacındaki isimler">
          {people.map((person, i) => <li key={i}>{person.label}</li>)}
        </ul>
      )}
    </div>
  );
});
