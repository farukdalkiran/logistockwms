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
};

export type EmployeeFunTitle = {
  title: string;
  detail: string;
  category: "cargo" | "attendance" | "role";
};

export function getEmployeeFunTitle(
  positionTitle: string | null | undefined,
  stats: EmployeeHighlightStats | undefined,
  isTopCargoContributor = false,
): EmployeeFunTitle {
  const title = (positionTitle || "").trim();
  const cargoSessions = stats?.cargoSessions ?? 0;
  const cargoPackages = stats?.cargoPackages ?? 0;
  const attendanceEntries = stats?.attendanceEntries ?? 0;
  const lateEntries = stats?.lateEntries ?? 0;
  const lateRate = attendanceEntries ? lateEntries / attendanceEntries : 0;

  if (isTopCargoContributor && cargoPackages > 0) {
    return {
      title: "Kargo Üstadı",
      detail: `${new Intl.NumberFormat("tr-TR").format(cargoPackages)} paket · ${cargoSessions} oturum · son 90 gün`,
      category: "cargo",
    };
  }
  if (lateEntries >= 5 && attendanceEntries >= 15 && lateRate >= 0.25) {
    return {
      title: "Mr. Geç Giriş",
      detail: `${lateEntries} geç giriş / ${attendanceEntries} mesai kaydı · son 90 gün`,
      category: "attendance",
    };
  }
  if (attendanceEntries >= 20 && lateEntries === 0) {
    return {
      title: "Dakiklik Efsanesi",
      detail: `${attendanceEntries} mesai kaydı · hiç geç giriş yok · son 90 gün`,
      category: "attendance",
    };
  }
  if (cargoSessions >= 5) {
    return {
      title: "Kargo Rotası Ustası",
      detail: `${cargoSessions} tamamlanan oturum · ${new Intl.NumberFormat("tr-TR").format(cargoPackages)} paket`,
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
    return { title: "Depo Ninja", detail: title, category: "role" };
  }
  return {
    title: title || "Ekip Oyuncusu",
    detail: title ? "Görev unvanı" : "LogiStock ekibi",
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
  return `${part("year")}-${part("month")}-${part("day")}`;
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
    const date = validDate(`${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    if (date && date.utc >= from) {
      return { date: `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`, year: y, daysUntil: Math.round((date.utc - from) / DAY_MS) };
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
