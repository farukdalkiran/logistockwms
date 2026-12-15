export type EmployeeCelebrationSource = {
  id: string;
  full_name: string;
  birthday: string | null;
  birthday_month_day: string | null;
  employment_date: string | null;
  position_title?: string | null;
  photo_url?: string | null;
};

export type EmployeeCelebration = {
  employeeId: string;
  fullName: string;
  kind: "birthday" | "anniversary";
  date: string;
  daysUntil: number;
  years?: number;
  positionTitle: string | null;
  photoUrl: string | null;
};

export type EmployeeHighlightStats = {
  cargoSessions: number;
  cargoPackages: number;
  attendanceEntries: number;
  lateEntries: number;
  transfersCreated?: number;
  transfersCompleted?: number;
  pickerTransfers?: number;
  transferLines?: number;
  sentUnits?: number;
  receivedUnits?: number;
  manualScanCompleted?: number;
  countExports?: number;
  putawayEvents?: number;
  pickingEvents?: number;
  boxUploads?: number;
  boxDeletes?: number;
};

export type EmployeeFunTitle = {
  title: string;
  detail: string;
  category: "cargo" | "attendance" | "role" | "inventory" | "count" | "special";
};

const NO_EXTRA_TITLE_EMPLOYEE_IDS = new Set(["46429", "90324", "10372"]);

export function getEmployeeFunTitle(
  positionTitle: string | null | undefined,
  stats: EmployeeHighlightStats | undefined,
  isTopCargoContributor = false,
  employeeId?: string,
  isTopPutawayContributor = false,
): EmployeeFunTitle | null {
  const title = (positionTitle || "").trim();
  const cargoSessions = stats?.cargoSessions ?? 0;
  const cargoPackages = stats?.cargoPackages ?? 0;
  const attendanceEntries = stats?.attendanceEntries ?? 0;
  const lateEntries = stats?.lateEntries ?? 0;
  const manualScanCompleted = stats?.manualScanCompleted ?? 0;
  const countExports = stats?.countExports ?? 0;
  const putawayEvents = stats?.putawayEvents ?? 0;
  const pickingEvents = stats?.pickingEvents ?? 0;
  const lateRate = attendanceEntries ? lateEntries / attendanceEntries : 0;
  const number = (value: number) => new Intl.NumberFormat("tr-TR").format(value);

  // Kişiye özel ünvanlar dinamik performans rozetlerinden daima önceliklidir.
  const fixedTitles: Record<string, EmployeeFunTitle> = {
    "39760": {
      title: "Boss",
      detail: "Sistemin sahibi. LogiStock'un kontrol merkezi.",
      category: "special",
    },
    "10294": {
      title: "LEGO İstihbarat Teşkilatı",
      detail: "Bilgi sızdırma ve ajanlık faaliyetleriyle tanınır.",
      category: "special",
    },
    "77242": {
      title: "Ex Amir",
      detail: "Eski amirlik dönemiyle anılır; saha tecrübesi yerinde.",
      category: "special",
    },
    "18904": {
      title: "Transfer Komutanı",
      detail: "Transfer operasyonlarının saha komutanı.",
      category: "inventory",
    },
    "10365": {
      title: "Has Lojistikçi",
      detail: "Depo ve sevkiyat operasyonlarının gediklisi.",
      category: "cargo",
    },
  };

  if (employeeId && fixedTitles[employeeId]) {
    return fixedTitles[employeeId];
  }
  if (employeeId && NO_EXTRA_TITLE_EMPLOYEE_IDS.has(employeeId)) {
    return null;
  }

  if (isTopCargoContributor && cargoPackages > 0) {
    return {
      title: "Kargo Üstadı",
      detail: number(cargoPackages) + " paket · " + cargoSessions + " tamamlanan oturum · son 90 gün",
      category: "cargo",
    };
  }
  if (isTopPutawayContributor && putawayEvents > 0) {
    return {
      title: "Raflama Üstadı",
      detail: number(putawayEvents) + " raflama · " + number(pickingEvents) + " ürün kaldırma · son 90 gün",
      category: "inventory",
    };
  }
  if (countExports >= 3 && manualScanCompleted >= 3) {
    return {
      title: "Sayım Operatörü",
      detail: countExports + " sayım Excel çıktısı · " + manualScanCompleted + " manuel tarama tamamlama · son 90 gün",
      category: "count",
    };
  }
  if (lateEntries >= 5 && attendanceEntries >= 15 && lateRate >= 0.25) {
    return {
      title: "Mr. Geç Giriş",
      detail: lateEntries + " geç giriş / " + attendanceEntries + " mesai kaydı (%" + Math.round(lateRate * 100) + ") · son 90 gün",
      category: "attendance",
    };
  }
  if (attendanceEntries >= 20 && lateEntries === 0) {
    return {
      title: "Dakiklik Efsanesi",
      detail: attendanceEntries + " mesai kaydı · hiç geç giriş yok · son 90 gün",
      category: "attendance",
    };
  }
  if (cargoSessions >= 5) {
    return {
      title: "Kargo Rotası Ustası",
      detail: cargoSessions + " tamamlanan oturum · " + number(cargoPackages) + " paket · son 90 gün",
      category: "cargo",
    };
  }

  const normalized = title.toLocaleLowerCase("tr-TR");
  if (normalized.includes("developer") || normalized.includes("geliştirici")) {
    return { title: "Sistemin Mimarı", detail: title || "Developer", category: "role" };
  }
  if (normalized.includes("finans") || normalized.includes("muhasebe")) {
    return { title: "Rakamların Muhafızı", detail: title, category: "role" };
  }
  if (normalized.includes("pazarlama")) {
    return { title: "Marka Büyücüsü", detail: title, category: "role" };
  }
  if (normalized.includes("müşteri")) {
    return { title: "Müşteri Kahramanı", detail: title, category: "role" };
  }
  if (normalized.includes("ürün")) {
    return { title: "Ürün Kaşifi", detail: title, category: "role" };
  }
  if (normalized.includes("online")) {
    return { title: "Dijital Operasyon Komutanı", detail: title, category: "role" };
  }
  if (["müdür", "yönetici", "lider", "amir", "şef"].some(word => normalized.includes(word))) {
    return { title: "Operasyon Kaptanı", detail: title || "Yönetim", category: "role" };
  }
  if (normalized.includes("kıdemli") && normalized.includes("depo")) {
    return { title: "Depo Ustası", detail: title, category: "role" };
  }
  if (normalized.includes("depo")) {
    return null;
  }
  return {
    title: title || "Ekip Oyuncusu",
    detail: title ? "Görev ünvanı" : "LogiStock ekibi",
    category: "role",
  };
}

const DAY_MS = 86_400_000;

export function getIstanbulToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (name: string) => parts.find(p => p.type === name)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function istanbulMinutes(value: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const hour = Number(parts.find(part => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find(part => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

function scheduledStartMinutes(employeeId: string, value: string) {
  // Bilinen vardiya planları. employee_shifts boş olduğu sürece bu planlar kullanılır.
  if (employeeId === "38310") return 7 * 60; // Ayşe Yiğitoğlu: 07:00
  if (employeeId === "46959") return 9 * 60; // Emre Eroğlu: 09:00
  if (employeeId === "10300") {
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Istanbul",
      weekday: "short",
    }).format(new Date(value));
    if (weekday === "Wed" || weekday === "Thu") return 9 * 60; // Oğuz Yılmaz: Çarşamba/Perşembe 09:00
  }
  return 8 * 60;
}

export function isLateAttendanceEntry(employeeId: string, checkInTime: string): boolean {
  return istanbulMinutes(checkInTime) > scheduledStartMinutes(employeeId, checkInTime) + 15;
}

function validDate(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const d = new Date(utc);
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day
    ? { year, month, day, utc }
    : null;
}

function nextOccurrence(month: number, day: number, from: number, year: number) {
  // 29 Şubat yalnızca gerçek artık yıllarda listelenir; hayalî tarih üretilmez.
  for (let y = year; y <= year + 5; y++) {
    const date = validDate(String(y) + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0"));
    if (date && date.utc >= from) {
      return {
        date: String(y) + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0"),
        year: y,
        daysUntil: Math.round((date.utc - from) / DAY_MS),
      };
    }
  }
  return null;
}

export function getUpcomingEmployeeEvents(
  employees: EmployeeCelebrationSource[],
  today: string,
  daysAhead = 90,
): EmployeeCelebration[] {
  const current = validDate(today);
  if (!current || !Number.isInteger(daysAhead) || daysAhead < 0) return [];
  const events: EmployeeCelebration[] = [];
  for (const employee of employees) {
    const birthday = employee.birthday && validDate(employee.birthday);
    let birthMonth: number | null = birthday ? birthday.month : null;
    let birthDay: number | null = birthday ? birthday.day : null;
    if (!birthday && employee.birthday_month_day) {
      const parts = /^(\d{2})-(\d{2})$/.exec(employee.birthday_month_day);
      if (parts) {
        birthMonth = Number(parts[1]);
        birthDay = Number(parts[2]);
      }
    }
    if (birthMonth !== null && birthDay !== null) {
      const next = nextOccurrence(birthMonth, birthDay, current.utc, current.year);
      if (next && next.daysUntil <= daysAhead) {
        events.push({
          employeeId: employee.id,
          fullName: employee.full_name,
          kind: "birthday",
          date: next.date,
          daysUntil: next.daysUntil,
          positionTitle: employee.position_title || null,
          photoUrl: employee.photo_url || null,
        });
      }
    }
    const hired = employee.employment_date && validDate(employee.employment_date);
    if (hired && hired.utc <= current.utc) {
      let next = nextOccurrence(hired.month, hired.day, current.utc, current.year);
      if (next && next.year - hired.year === 0) {
        next = nextOccurrence(hired.month, hired.day, current.utc, current.year + 1);
      }
      if (next && next.daysUntil <= daysAhead) {
        events.push({
          employeeId: employee.id,
          fullName: employee.full_name,
          kind: "anniversary",
          date: next.date,
          daysUntil: next.daysUntil,
          years: next.year - hired.year,
          positionTitle: employee.position_title || null,
          photoUrl: employee.photo_url || null,
        });
      }
    }
  }
  return events.sort((a, b) => a.daysUntil - b.daysUntil || a.fullName.localeCompare(b.fullName, "tr"));
}
