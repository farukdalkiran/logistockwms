"use client";

import { useEffect, useRef } from "react";

type Flake = {
  x: number; y: number;
  depth: number; // 0 uzak, 1 yakın: boyut, hız ve rüzgâr etkisi buna bağlı
  size: number; speed: number;
  phase: number; swayRate: number; swayWidth: number;
  sprite: HTMLCanvasElement;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);

/** Taneler bir kez çizilir, her karede yalnızca kopyalanır. */
function createSprites() {
  const make = (draw: (c: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 48;
    const c = canvas.getContext("2d")!;
    c.translate(24, 24);
    draw(c);
    return canvas;
  };
  // Soğuk mavi kenar, beyaz panellerin üstünde de görünmesini sağlar.
  const soft = make((c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 22);
    g.addColorStop(0, "rgba(250,253,255,1)");
    g.addColorStop(0.4, "rgba(236,243,252,.95)");
    g.addColorStop(0.7, "rgba(200,216,236,.5)");
    g.addColorStop(1, "rgba(180,202,228,0)");
    c.fillStyle = g;
    c.fillRect(-24, -24, 48, 48);
  });
  const crystal = make((c) => {
    c.lineCap = "round";
    for (const [color, width] of [["rgba(140,170,208,.6)", 5.5], ["#fff", 3]] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      for (let arm = 0; arm < 6; arm++) {
        const a = (arm * Math.PI) / 3;
        const at = (r: number, off = 0): [number, number] => [Math.cos(a + off) * r, Math.sin(a + off) * r];
        c.moveTo(0, 0); c.lineTo(...at(20));
        c.moveTo(...at(10)); c.lineTo(...at(17, 0.38));
        c.moveTo(...at(10)); c.lineTo(...at(17, -0.38));
      }
      c.stroke();
    }
  });
  return { soft, crystal };
}

export function Snowfall({ dense }: { dense: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const root = document.documentElement;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const { soft, crystal } = createSprites();

    const flakes: Flake[] = [];
    let width = 0, height = 0;
    let frame = 0, last = 0;
    let wind = 0, windTarget = 0, nextGust = 0, gustEnd = 0;
    let quality = (navigator.hardwareConcurrency || 8) <= 4 ? 0.5 : 1;
    let slowFrames = 0;

    const createFlake = (anywhere: boolean): Flake => {
      const depth = Math.pow(Math.random(), 1.8); // çoğu küçük ve uzak
      const size = 3.5 + depth * 15 + random(0, 2);
      return {
        depth, size,
        x: random(0, width),
        y: anywhere ? random(-height, height) : -size,
        speed: random(20, 38) + depth * random(45, 85),
        phase: random(0, Math.PI * 2),
        swayRate: random(0.4, 1.3),
        swayWidth: random(5, 20),
        sprite: depth > 0.45 && Math.random() < 0.65 ? crystal : soft,
      };
    };

    const populate = () => {
      const area = width * height;
      const base = dense
        ? Math.min(170, Math.max(45, area / 8500))
        : Math.min(60, Math.max(20, area / 28000));
      const count = Math.round(base * quality);
      while (flakes.length < count) flakes.push(createFlake(true));
      flakes.length = count;
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      populate();
    };

    const setGust = (direction: -1 | 0 | 1) => {
      windTarget = direction * random(110, 230);
      // Ağaç ve şapka da aynı rüzgârla eğilir (new-year.css).
      if (direction) root.dataset.wind = direction > 0 ? "right" : "left";
      else delete root.dataset.wind;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = now - last;
      if (elapsed < 14) return; // 120/144 Hz ekranlarda boşuna çizme
      last = now;
      const dt = Math.min(elapsed, 50) / 1000;

      // Cihaz zorlanıyorsa tane sayısını kendiliğinden azalt.
      if (elapsed > 28 && elapsed < 250) slowFrames++;
      else if (slowFrames > 0) slowFrames -= 0.5;
      if (slowFrames > 45 && quality > 0.3) {
        quality *= 0.6;
        slowFrames = 0;
        populate();
      }

      if (!windTarget && now > nextGust) {
        setGust(Math.random() < 0.5 ? -1 : 1);
        gustEnd = now + random(2600, 4800);
      } else if (windTarget && now > gustEnd) {
        setGust(0);
        nextGust = now + random(9000, 20000);
      }
      wind += (windTarget - wind) * Math.min(1, dt * 1.3);
      const force = Math.min(1, Math.abs(wind) / 200);

      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.phase += flake.swayRate * dt * (1 + force * 2);
        const swirl = Math.sin(flake.phase);
        flake.x += (wind * (0.45 + flake.depth) + swirl * flake.swayWidth) * dt;
        // Rüzgârda taneler savrulur: kimi yükselir, kimi hızlanır.
        flake.y += (flake.speed + Math.cos(flake.phase * 1.7) * 70 * force) * dt;

        if (flake.y > height + flake.size) Object.assign(flake, createFlake(false));
        if (flake.x > width + 20) flake.x = -20;
        else if (flake.x < -20) flake.x = width + 20;

        ctx.globalAlpha = (dense ? 0.55 : 0.4) + flake.depth * 0.4;
        ctx.drawImage(flake.sprite, flake.x - flake.size / 2, flake.y - flake.size / 2, flake.size, flake.size);
      }
      ctx.globalAlpha = 1;
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      delete root.dataset.wind;
    };
    const sync = () => {
      stop();
      if (document.hidden || reducedMotion.matches) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      last = performance.now();
      wind = windTarget = 0;
      nextGust = last + random(3500, 7000);
      frame = requestAnimationFrame(tick);
    };

    resize();
    sync();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", sync);
    reducedMotion.addEventListener("change", sync);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", sync);
      reducedMotion.removeEventListener("change", sync);
    };
  }, [dense]);

  // z-45: sayfa içeriğinin önünde; navbar menüleri ve pencerelerin arkasında.
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] h-full w-full print:hidden"
    />
  );
}
