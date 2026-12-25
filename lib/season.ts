/**
 * Yılbaşı temasının tek ayar noktası. Tarihler İstanbul saatidir.
 * Bitiş anı geçince tema kapanır, gizlenen anasayfa panelleri geri gelir.
 */
export const NEW_YEAR_THEME = {
  startsAt: Date.parse("2026-12-25T00:00:00+03:00"),
  // 3 Ocak dahil: 4 Ocak 00:00'da kapanır.
  endsAt: Date.parse("2027-01-04T00:00:00+03:00"),
  midnight: Date.parse("2027-01-01T00:00:00+03:00"),
  year: 2027,
} as const;

export function isNewYearTheme(now: number = Date.now()) {
  return now >= NEW_YEAR_THEME.startsAt && now < NEW_YEAR_THEME.endsAt;
}

/** Ağaca özel isim ayarları; personel kayıtlarını etkilemez. Yalnızca ada bakılır. */
export const TREE_NAMES = {
  hidden: ["Aytekin"],
  extra: ["Burak", "Kaan", "Sinan"],
  bottom: ["Çağlanur", "Ayşe", "Begüm", "Oğuz", "Havva"],
};

const firstName = (label: string) => label.split(" ")[0];

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Süslerin yukarıdan aşağıya sırası: gizlenenler çıkar, ek isimler girer, kalanı
 * rastgele dizilir. Alt sıra isimleri, araya birkaç kişi karışarak sona yerleşir.
 */
export function arrangeOrnaments<T extends { label: string }>(people: T[], create: (label: string) => T): T[] {
  const visible = people.filter((p) => !TREE_NAMES.hidden.includes(firstName(p.label)));
  const present = new Set(visible.map((p) => firstName(p.label)));
  const all = [...visible, ...TREE_NAMES.extra.filter((name) => !present.has(name)).map(create)];

  const isBottom = (p: T) => TREE_NAMES.bottom.includes(firstName(p.label));
  const others = shuffle(all.filter((p) => !isBottom(p)));
  const mixedIn = Math.min(3, others.length);
  return [
    ...others.slice(mixedIn),
    ...shuffle([...others.slice(0, mixedIn), ...all.filter(isBottom)]),
  ];
}

/** Süslerde görünecek kısa adlar: ad, aynı ad birden çoksa soyadının baş harfiyle. */
export function ornamentLabels(fullNames: string[]): string[] {
  const titleCase = (word: string) =>
    word.charAt(0).toLocaleUpperCase("tr") + word.slice(1).toLocaleLowerCase("tr");
  const parsed = fullNames.map((name) => {
    const parts = name.trim().split(/\s+/).filter(Boolean).map(titleCase);
    return { first: parts[0] ?? "", last: parts.length > 1 ? parts[parts.length - 1] : "" };
  });
  const counts = new Map<string, number>();
  parsed.forEach(({ first }) => counts.set(first, (counts.get(first) ?? 0) + 1));
  return parsed.map(({ first, last }) =>
    (counts.get(first) ?? 0) > 1 && last ? `${first} ${last.charAt(0)}.` : first);
}
