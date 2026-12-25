/** Ağacın ölçüleri. Tuval, ışıklar ve süsler aynı 1000 x 1060 alanı kullanır. */
export const TREE = { width: 1000, height: 1060, cx: 500, top: 96, base: 890 } as const;

/** Verilen yükseklikte ağacın yarı genişliği. */
export function halfWidth(y: number) {
  const t = Math.min(1, Math.max(0, (y - TREE.top) / (TREE.base - TREE.top)));
  return 16 + 444 * Math.pow(t, 0.9);
}

/** Her açılışta aynı ağaç çıksın diye tohumlu rastgelelik. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Slot = { x: number; y: number };

/**
 * Süsleri sıra sıra ağaca yerleştirir. Kişi sayısı arttıkça süsler küçülür,
 * böylece ekip kaç kişi olursa olsun herkes ağaca sığar.
 */
export function placeOrnaments(count: number): { scale: number; slots: Slot[] } {
  if (count <= 0) return { scale: 1, slots: [] };

  let scale = 1.35;
  let rows: { y: number; capacity: number }[] = [];
  for (; scale > 0.3; scale -= 0.02) {
    rows = [];
    for (let y = TREE.top + 104; y <= TREE.base - 34 * scale; y += 63 * scale) {
      const capacity = Math.floor((2 * halfWidth(y) * 0.94) / (99 * scale));
      if (capacity > 0) rows.push({ y, capacity });
    }
    if (rows.reduce((sum, row) => sum + row.capacity, 0) >= count) break;
  }

  // Kişileri sıralara kapasiteyle orantılı dağıt; hiçbir sıra taşmaz.
  const total = rows.reduce((sum, row) => sum + row.capacity, 0);
  const slots: Slot[] = [];
  let seen = 0;
  for (const row of rows) {
    seen += row.capacity;
    const n = Math.min(row.capacity, Math.round((seen / total) * count) - slots.length);
    const span = 2 * halfWidth(row.y) * 0.94;
    const pitch = Math.min(span / Math.max(n, 1), 99 * scale * 1.7);
    for (let i = 0; i < n; i++) {
      const offset = (i - (n - 1) / 2) * pitch;
      // Sıralar, ağaca dolanmış zincir gibi ortada hafifçe sarkar.
      const drape = (1 - (offset / (span / 2)) ** 2) * 16 * scale;
      slots.push({ x: TREE.cx + offset, y: row.y + drape });
    }
  }
  return { scale, slots };
}
