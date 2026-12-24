/**
 * Resmî PTT listesi üzerinde arama ve serbest yazılmış adresi mahalleye eşleştirme.
 * Saf hesaplama: veritabanını okumaz, kayıtlı adresi değiştirmez.
 */

/** [plaka, il, [[ilçe, { posta kodu: "mahalle|mahalle" }]]] */
export type PostalDataset = {
  source: string;
  date: string;
  count: number;
  provinces: [number, string, [string, Record<string, string>][]][];
};

export type PostalPlace = {
  province: string;
  district: string;
  name: string;
  /** Çoğu mahallede tek kod vardır; birkaç köyde birden fazla olabilir. */
  codes: string[];
  village: boolean;
};

export type AddressInput = {
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  street?: string | null;
  street_2?: string | null;
};

export type PostalMatch = {
  /** Adresten okunabilen il ve ilçe (resmî yazımıyla). */
  province: string | null;
  district: string | null;
  recordCode: string | null;
  /** same: resmî kodla aynı, different: farklı, unlisted: listede olmayan kod, missing: kayıtta kod yok. */
  codeStatus: "same" | "different" | "unlisted" | "unchecked" | "missing";
  best: PostalPlace | null;
  confidence: "exact" | "likely" | "none";
  candidates: PostalPlace[];
  /** Kayıttaki posta kodunu kullanan resmî mahalleler. */
  sameCode: { total: number; places: PostalPlace[] };
};

type IndexedPlace = PostalPlace & { key: string; districtKey: string; provinceKey: string; searchText: string };

export type PostalIndex = {
  places: IndexedPlace[];
  byName: Map<string, IndexedPlace[]>;
  byCode: Map<string, IndexedPlace[]>;
  /** İlçe anahtarı -> bulunduğu iller. */
  districts: Map<string, { name: string; province: string }[]>;
  provinces: Map<string, string>;
  provinceByPlate: Map<string, string>;
};

const LETTERS: Record<string, string> = { ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u" };

/** Türkçe yazım farklarını eşitler; harfle rakamı ayırır ("7Adatepe" -> "7 adatepe"). */
export function foldText(value: unknown): string {
  // 72 bin ad için çalışır: yerel ayarlı toLocaleLowerCase yerine yalnızca I/İ ayrı ele alınır.
  let text = String(value ?? "").replace(/I/g, "ı").replace(/İ/g, "i").toLowerCase()
    .replace(/[ışğüöçâîû]/g, (letter) => LETTERS[letter]);
  if (/[^\x00-\x7f]/.test(text)) text = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  return text
    .replace(/camii/g, "cami")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/([a-z])(\d)/g, "$1 $2").replace(/(\d)([a-z])/g, "$1 $2")
    .trim();
}
const compact = (value: unknown) => foldText(value).replaceAll(" ", "");

export function buildPostalIndex(dataset: PostalDataset): PostalIndex {
  const index: PostalIndex = {
    places: [], byName: new Map(), byCode: new Map(),
    districts: new Map(), provinces: new Map(), provinceByPlate: new Map(),
  };
  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key);
    if (list) list.push(value); else map.set(key, [value]);
  };
  for (const [plate, province, districts] of dataset.provinces) {
    const provinceKey = compact(province);
    index.provinces.set(provinceKey, province);
    index.provinceByPlate.set(String(plate).padStart(2, "0"), province);
    for (const [district, byCode] of districts) {
      const districtKey = compact(district);
      const suffix = ` ${foldText(district)} ${foldText(province)} `;
      push(index.districts, districtKey, { name: district, province });
      const inDistrict = new Map<string, IndexedPlace>();
      for (const [code, names] of Object.entries(byCode)) {
        for (const name of names.split("|")) {
          let place = inDistrict.get(name);
          if (!place) {
            const village = / Köyü(,|$)/.test(name);
            const folded = foldText(name);
            // "Çukurköy Köyü, Yukarı" -> "cukurkoy"
            const base = village || name.includes(",") ? foldText(name.split(",")[0].replace(/ Köyü$/, "")) : folded;
            place = {
              province, district, name, codes: [], village, districtKey, provinceKey,
              key: base.replaceAll(" ", ""),
              searchText: ` ${folded}${suffix}`,
            };
            inDistrict.set(name, place);
            index.places.push(place);
            push(index.byName, place.key, place);
          }
          place.codes.push(code);
          push(index.byCode, code, place);
        }
      }
    }
  }
  return index;
}

const toPublic = ({ province, district, name, codes, village }: PostalPlace): PostalPlace =>
  ({ province, district, name, codes, village });

const byLocation = (a: PostalPlace, b: PostalPlace) =>
  a.province.localeCompare(b.province, "tr") || a.district.localeCompare(b.district, "tr") || a.name.localeCompare(b.name, "tr");

/** "göztepe kadıköy" veya "34730" gibi aramalar. Kelimeler herhangi bir sırada yazılabilir. */
export function searchPostal(
  index: PostalIndex,
  query: string,
  scope: { province?: string; district?: string } = {},
  limit = 60,
): { total: number; places: PostalPlace[] } {
  const digits = query.replace(/\s/g, "");
  const isCode = /^\d{3,5}$/.test(digits);
  const words = foldText(query).split(" ").filter((word) => word && !MAHALLE.has(word));
  const provinceKey = compact(scope.province);
  const districtKey = compact(scope.district);
  if (!words.length && !(provinceKey && districtKey)) return { total: 0, places: [] };

  const nameKey = words.join("");
  const matches: { place: IndexedPlace; rank: number }[] = [];
  for (const place of index.places) {
    if (provinceKey && place.provinceKey !== provinceKey) continue;
    if (districtKey && place.districtKey !== districtKey) continue;
    if (words.length) {
      const matched = (isCode && place.codes.some((code) => code.startsWith(digits)))
        || words.every((word) => place.searchText.includes(` ${word}`));
      if (!matched) continue;
    }
    matches.push({ place, rank: !words.length || place.key === nameKey ? 0 : place.key.startsWith(words[0]) ? 1 : 2 });
  }
  matches.sort((a, b) => a.rank - b.rank || byLocation(a.place, b.place));
  return { total: matches.length, places: matches.slice(0, limit).map(({ place }) => toPublic(place)) };
}

const MAHALLE = new Set(["mah", "mh", "mahalle", "mahallesi", "mahallesinde", "mahalesi", "mahellesi", "mahl", "mhl", "mahal"]);
const VILLAGE = new Set(["koy", "koyu"]);
/** Bu kelimelerden önce gelen ad mahalle değil, sokak veya bina adıdır. */
const STREET = new Set([
  "sok", "sokak", "sokagi", "sk", "cad", "cadde", "caddesi", "cd", "bulvar", "bulvari", "blv", "bul", "yolu",
  "apt", "apartman", "apartmani", "site", "sitesi", "sit", "blok", "plaza", "konutlari", "evleri", "okulu", "koleji",
]);

/** Kelime dizisinde geçen, haritada karşılığı olan 1-3 kelimelik adları bulur. */
function findNames<T>(tokens: string[], map: Map<string, T>, skipIfFollowedBy?: Set<string>[]): Set<string> {
  const found = new Set<string>();
  for (let start = 0; start < tokens.length; start += 1) {
    for (let size = Math.min(3, tokens.length - start); size >= 1; size -= 1) {
      const key = tokens.slice(start, start + size).join("");
      if (!map.has(key)) continue;
      const next = tokens[start + size];
      if (next && skipIfFollowedBy?.some((set) => set.has(next))) continue;
      found.add(key);
      break;
    }
  }
  return found;
}

const SCORE = { named: 50, mentioned: 20, code: 40, districtInCity: 30, districtInLines: 25, districtOfCode: 15 };

export function matchPostal(index: PostalIndex, input: AddressInput): PostalMatch {
  const cityTokens = foldText(`${input.city ?? ""} ${input.region ?? ""}`).split(" ").filter(Boolean);
  const lines = [input.street, input.street_2].map((line) => foldText(line).split(" ").filter(Boolean));
  const rawCode = String(input.postal_code ?? "").replace(/\D/g, "");
  const recordCode = String(input.postal_code ?? "").trim() || null;
  const codePlaces = index.byCode.get(rawCode) ?? [];
  const codeProvince = rawCode.length === 5 ? index.provinceByPlate.get(rawCode.slice(0, 2)) ?? null : null;

  // 1. İl: önce şehir alanı, sonra o alandaki ilçe, sonra posta kodu, en son adres satırları.
  // "Merkez" her ilde olabildiği için tek başına ili belirlemez.
  const cityDistricts = [...findNames(cityTokens, index.districts)];
  const lineDistricts = [...new Set(lines.flatMap((tokens) => [...findNames(tokens, index.districts, [MAHALLE, STREET, VILLAGE])]))];
  let provinces = [...findNames(cityTokens, index.provinces)].map((key) => index.provinces.get(key)!);
  if (!provinces.length) {
    const fromDistricts = [...new Set(cityDistricts.filter((key) => key !== "merkez")
      .flatMap((key) => index.districts.get(key)!.map((item) => item.province)))];
    provinces = codeProvince && fromDistricts.includes(codeProvince) ? [codeProvince] : fromDistricts;
  }
  if (!provinces.length && codeProvince) provinces = [codeProvince];
  if (!provinces.length) {
    provinces = [...new Set(lines.flatMap((tokens) => [...findNames(tokens, index.provinces, [MAHALLE, STREET])]))]
      .map((key) => index.provinces.get(key)!);
  }
  const allowed = new Set(provinces);
  const inScope = (place: IndexedPlace) => !allowed.size || allowed.has(place.province);

  const isDistrictOf = (key: string) => index.districts.get(key)!.some((item) => !allowed.size || allowed.has(item.province));
  // "Kırıkkale" veya "Çankaya" gibi adlarda il adıyla aynı olan ilçe, ilçe bilgisi sayılmaz.
  const usable = (key: string) => isDistrictOf(key) && !index.provinces.has(key);
  const inCity = new Set(cityDistricts.filter(usable));
  const inLines = new Set(lineDistricts.filter((key) => usable(key) && key !== "merkez"));
  const districtsOfCode = new Set(codePlaces.filter(inScope).map((place) => place.districtKey));

  // 2. Mahalle: "... mah." öncesindeki en uzun resmî ad; yoksa satırda açıkça geçen ad.
  const scores = new Map<IndexedPlace, number>();
  const score = (place: IndexedPlace, points: number) => scores.set(place, Math.max(scores.get(place) ?? 0, points));
  for (const tokens of lines) {
    tokens.forEach((token, position) => {
      const village = VILLAGE.has(token);
      if (!MAHALLE.has(token) && !village) return;
      for (let size = Math.min(5, position); size >= 1; size -= 1) {
        const key = tokens.slice(position - size, position).join("");
        const places = (index.byName.get(key) ?? []).filter((place) => inScope(place) && (!village || place.village));
        if (/^\d+$/.test(key) || !places.length) continue;
        places.forEach((place) => score(place, SCORE.named));
        return;
      }
    });
  }
  if (!scores.size) {
    const known = (place: IndexedPlace) => place.codes.includes(rawCode) || inCity.has(place.districtKey) || inLines.has(place.districtKey);
    for (const tokens of [...lines, cityTokens]) {
      for (const key of findNames(tokens, index.byName, [STREET])) {
        if (key.length < 5 || inCity.has(key) || inLines.has(key) || index.provinces.has(key)) continue;
        index.byName.get(key)!.filter((place) => inScope(place) && known(place)).forEach((place) => score(place, SCORE.mentioned));
      }
    }
  }

  // 3. Aynı adlı mahalleleri ilçe ve posta koduyla ayır.
  const ranked = [...scores].map(([place, base]) => ({
    place,
    named: base === SCORE.named,
    total: base
      + (place.codes.includes(rawCode) ? SCORE.code : districtsOfCode.has(place.districtKey) ? SCORE.districtOfCode : 0)
      + (inCity.has(place.districtKey) ? SCORE.districtInCity : inLines.has(place.districtKey) ? SCORE.districtInLines : 0),
  })).sort((a, b) => b.total - a.total || byLocation(a.place, b.place));

  const [first, second] = ranked;
  const clear = Boolean(first && (!second || first.total - second.total >= 10));
  const best = clear ? first.place : null;
  const located = best && (best.codes.includes(rawCode) || inCity.has(best.districtKey) || inLines.has(best.districtKey));
  const confidence = !best ? "none" : first.named && located ? "exact" : "likely";

  // 4. İlçe: eşleşen mahalleden, yoksa adreste veya posta kodunda tek seçenek kaldıysa ondan.
  const districtName = (key: string) => index.districts.get(key)!.find((item) => !allowed.size || allowed.has(item.province))!.name;
  // Satırda geçen ilçe adı sokak adı da olabilir ("Fatih Sultan Mehmet Cad."); posta koduyla çelişiyorsa kullanılmaz.
  const lineDistrict = new Set([...inLines].filter((key) => !districtsOfCode.size || districtsOfCode.has(key)));
  const onlyDistrict = [inCity, districtsOfCode, lineDistrict].find((set) => set.size === 1);
  const province = best?.province ?? (provinces.length === 1 ? provinces[0] : null);
  const sameCode = codePlaces.filter(inScope);

  return {
    province,
    district: best?.district ?? (province && onlyDistrict ? districtName([...onlyDistrict][0]) : null),
    recordCode,
    codeStatus: !recordCode ? "missing"
      : !codePlaces.length ? "unlisted"
      : best ? (best.codes.includes(rawCode) ? "same" : "different")
      : sameCode.length ? "unchecked" : "different",
    best: best ? toPublic(best) : null,
    confidence,
    candidates: ranked.slice(0, 12).map(({ place }) => toPublic(place)),
    sameCode: { total: sameCode.length, places: [...sameCode].sort(byLocation).slice(0, 60).map(toPublic) },
  };
}
