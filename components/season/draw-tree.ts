import { TREE, halfWidth, seeded } from "./tree-layout";

const GREENS = ["#0e3521", "#144629", "#1a5531", "#22673c", "#2f7a49"];

/** Çam ağacını dal dal, iğne iğne çizer. Bir kez çalışır; sonrası sabit görüntüdür. */
export function drawTree(ctx: CanvasRenderingContext2D) {
  const rand = seeded(2027);
  const between = (a: number, b: number) => a + rand() * (b - a);
  ctx.lineCap = "round";

  const trunk = ctx.createLinearGradient(460, 0, 540, 0);
  trunk.addColorStop(0, "#2e1a10");
  trunk.addColorStop(0.45, "#6a4226");
  trunk.addColorStop(1, "#24130b");
  ctx.fillStyle = trunk;
  ctx.fillRect(464, TREE.base - 40, 72, 166);

  // Dalların arasından arka plan görünmesin diye koyu gövde.
  ctx.fillStyle = "#0b2a1a";
  ctx.beginPath();
  ctx.moveTo(TREE.cx, TREE.top);
  for (let y = TREE.top; y <= TREE.base - 14; y += 20) ctx.lineTo(TREE.cx + halfWidth(y) * 0.84, y);
  for (let y = TREE.base - 14; y >= TREE.top; y -= 20) ctx.lineTo(TREE.cx - halfWidth(y) * 0.84, y);
  ctx.fill();

  const layers = 23;
  for (let layer = layers; layer >= 0; layer--) {
    const y = TREE.top + 26 + (layer / layers) * (TREE.base - TREE.top - 26);
    const w = halfWidth(y);
    const boughs = Math.max(4, Math.round(w / 17));

    // Üst dalların alt dallara düşürdüğü gölge katmanlara derinlik verir.
    ctx.fillStyle = "rgba(4,20,12,.16)";
    ctx.beginPath();
    ctx.ellipse(TREE.cx, y + 8, w * 0.92, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let b = 0; b <= boughs; b++) {
      const side = (b / boughs) * 2 - 1; // -1 sol, 1 sağ
      const reach = w * between(0.93, 1.07);
      const tipX = TREE.cx + side * reach;
      const tipY = y + between(-6, 14) + (1 - Math.abs(side)) * 14;
      const startX = TREE.cx + side * reach * 0.42;
      const startY = y - Math.min(66, 24 + w * 0.14);
      const midX = (startX + tipX) / 2;
      const midY = (startY + tipY) / 2 - 8;

      // Işık sol üstten geliyor.
      const light = Math.max(0, Math.min(1, 0.55 - side * 0.3 + between(-0.25, 0.25)));
      const needles = Math.round(14 + w * 0.05);
      for (let shade = 0; shade < 2; shade++) {
        ctx.strokeStyle = GREENS[Math.min(4, Math.round(light * 3) + shade)];
        ctx.lineWidth = shade ? 1.5 : 2.3;
        ctx.beginPath();
        for (let n = shade; n < needles; n += shade ? 2 : 1) {
          const t = n / needles;
          const u = 1 - t;
          const px = u * u * startX + 2 * u * t * midX + t * t * tipX;
          const py = u * u * startY + 2 * u * t * midY + t * t * tipY;
          const angle = Math.atan2(
            2 * u * (midY - startY) + 2 * t * (tipY - midY),
            2 * u * (midX - startX) + 2 * t * (tipX - midX),
          );
          const length = between(11, 19) * (1 - t * 0.35);
          for (const dir of [-1, 1]) {
            const a = angle + dir * between(0.45, 0.85);
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(a) * length, py + Math.sin(a) * length + 2);
          }
        }
        ctx.stroke();
      }

      // Uçlarda kalan ince kar.
      if (rand() < 0.34) {
        ctx.strokeStyle = "rgba(240,247,255,.6)";
        ctx.lineWidth = between(1.8, 3.2);
        ctx.beginPath();
        ctx.moveTo(tipX - side * 19, tipY - 6);
        ctx.quadraticCurveTo(tipX - side * 7, tipY - 7, tipX, tipY - 1);
        ctx.stroke();
      }
    }
  }
}
