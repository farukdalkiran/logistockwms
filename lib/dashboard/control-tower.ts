// lib/dashboard/control-tower.ts
// Anasayfa "Depo Kontrol Merkezi" metrikleri. Yalnızca SELECT sorguları çalıştırır;
// hiçbir tabloya yazmaz. Tüm gün sınırları Türkiye saatine (UTC+3, DST yok) göredir.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const TR_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE = 1000;
const WINDOW_DAYS = 14;

export type ThroughputDay = {
  date: string; // YYYY-MM-DD (TR)
  label: string; // 21 Ara
  weekday: string; // Pzt
  parcels: number; // kargo terminalinde okutulan gönderi (cargo_logs)
  transferScans: number; // transfer toplama okutmaları (başarılı, adet)
  putaways: number; // rafa yerleştirme işlemi
};

export type BranchStock = { id: string; name: string; type: string; qty: number; sku: number };

export type ControlTowerMetrics = {
  windowDays: number;
  throughput: ThroughputDay[];
  inventory: {
    totalQty: number;
    skuCount: number;
    rowCount: number;
    locationCount: number;
    locatedRows: number;
    /** Raf adreslemesi kullanan (en az bir adresli satırı olan) lokasyonlardaki stok satırı. */
    addressingRows: number;
    byBranch: BranchStock[];
  };
  transfers30: {
    total: number;
    completed: number;
    cancelled: number;
    open: number;
    avgLeadHours: number | null;
    /** Varışta sayımı yapılmış tamamlanan transferler. */
    counted: number;
    /** Hiç teslim sayımı girilmeden kapanan (otomatik/hareketsiz) transferler. */
    uncounted: number;
    lines: number;
    matchedLines: number;
    sentQty: number;
    receivedQty: number;
  };
  scanQuality7d: { success: number; failed: number };
  exceptions: {
    missingAddress7d: number;
    returns7d: number;
    scanFailures7d: number;
    staleOpenTransfers: number;
    uncountedTransfers30d: number;
    activeCargoSessions: number;
  };
  workforce: { checkedInToday: number; onSiteNow: number };
};

/** UTC zaman damgasını TR takvim gününe (YYYY-MM-DD) çevirir. */
export function trDayKey(value: string | number | Date) {
  const ms = new Date(value).getTime();
  return new Date(ms + TR_OFFSET_MS).toISOString().slice(0, 10);
}

/** TR gün anahtarının başlangıç anı (ISO, +03:00). */
function trDayStartIso(key: string) {
  return `${key}T00:00:00+03:00`;
}

function shiftDay(key: string, days: number) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

type QueryResult<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/** PostgREST 1000 satır sınırını sayfalayarak aşar (salt okunur). */
async function fetchAll<T>(build: (from: number, to: number) => QueryResult<T>, cap = 20000) {
  const rows: T[] = [];
  for (let from = 0; from < cap; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    const page = data || [];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows;
}

export async function fetchControlTowerMetrics(
  db: SupabaseClient,
  opts: {
    targetBranchId: string | null;
    branchEmployeeIds: string[];
    branches: { id: string; name: string; type?: string | null }[];
  },
): Promise<ControlTowerMetrics> {
  const { targetBranchId, branchEmployeeIds } = opts;
  const now = Date.now();
  const todayKey = trDayKey(now);
  const windowStartKey = shiftDay(todayKey, -(WINDOW_DAYS - 1));
  const windowStart = trDayStartIso(windowStartKey);
  const sevenStart = trDayStartIso(shiftDay(todayKey, -6));
  const thirtyStart = trDayStartIso(shiftDay(todayKey, -29));
  const todayStart = trDayStartIso(todayKey);
  const noEmployees = targetBranchId !== null && branchEmployeeIds.length === 0;

  // Oturumlar pencereden 1 gün önce başlayabilir; gece yarısını aşan okutmalar kaybolmasın.
  const sessionsP = noEmployees
    ? Promise.resolve([] as { id: string; started_at: string; status: string | null }[])
    : fetchAll<{ id: string; started_at: string; status: string | null }>((from, to) => {
        let q = db
          .from("cargo_sessions")
          .select("id, started_at, status")
          .gte("started_at", trDayStartIso(shiftDay(windowStartKey, -1)))
          .order("started_at", { ascending: true })
          .range(from, to);
        if (targetBranchId) q = q.in("employee_id", branchEmployeeIds);
        return q;
      });

  // Gönderi sayısı gerçek okutma kayıtlarından gelir: açık oturumun total_items
  // alanı oturum kapanana kadar 0 kalır.
  const cargoLogsP = noEmployees
    ? Promise.resolve([] as { session_id: string; scanned_at: string }[])
    : fetchAll<{ session_id: string; scanned_at: string }>((from, to) =>
        db
          .from("cargo_logs")
          .select("session_id, scanned_at")
          .gte("scanned_at", windowStart)
          .order("scanned_at", { ascending: true })
          .range(from, to),
      );

  const scansP = fetchAll<{ created_at: string; status: string | null; scan_type: string | null; scanned_qty: number | null }>(
    (from, to) => {
      let q = db
        .from("scan_logs")
        .select("created_at, status, scan_type, scanned_qty")
        .gte("created_at", windowStart)
        .order("created_at", { ascending: true })
        .range(from, to);
      if (targetBranchId) q = q.eq("branch_id", targetBranchId);
      return q;
    },
  );

  const putawayP = fetchAll<{ created_at: string }>((from, to) => {
    let q = db
      .from("transaction_logs")
      .select("created_at")
      .eq("action_type", "INVENTORY_PUTAWAY")
      .gte("created_at", windowStart)
      .order("created_at", { ascending: true })
      .range(from, to);
    if (targetBranchId) {
      q = branchEmployeeIds.length > 0
        ? q.or(`branch_id.eq.${targetBranchId},employee_id.in.(${branchEmployeeIds.join(",")})`)
        : q.eq("branch_id", targetBranchId);
    }
    return q;
  });

  const stocksP = fetchAll<{ product_id: string; branch_id: string; quantity: number | null; shelf_location: string | null }>(
    (from, to) => {
      let q = db
        .from("stocks")
        .select("product_id, branch_id, quantity, shelf_location")
        .gt("quantity", 0)
        .order("id", { ascending: true })
        .range(from, to);
      if (targetBranchId) q = q.eq("branch_id", targetBranchId);
      return q;
    },
  );

  const transfersP = fetchAll<{ id: string; status: string | null; created_at: string; last_activity_at: string | null; shipped_at: string | null }>(
    (from, to) => {
      let q = db
        .from("transfers")
        .select("id, status, created_at, last_activity_at, shipped_at")
        .gte("created_at", thirtyStart)
        .order("created_at", { ascending: true })
        .range(from, to);
      if (targetBranchId) q = q.or(`from_branch_id.eq.${targetBranchId},to_branch_id.eq.${targetBranchId}`);
      return q;
    },
  );

  // Eksik parça / kargo kayıtlarında şube alanı yok: mevcut panel gibi genel toplam.
  const cargoRecordsP = fetchAll<{ missing_address: boolean | null; is_returned: boolean | null }>((from, to) =>
    db
      .from("cargo_records")
      .select("missing_address, is_returned")
      .gte("created_at", sevenStart)
      .order("created_at", { ascending: true })
      .range(from, to),
  );

  const attendanceP = fetchAll<{ check_in_time: string | null; check_out_time: string | null; status: string | null }>(
    (from, to) => {
      let q = db
        .from("attendance")
        .select("check_in_time, check_out_time, status")
        .gte("check_in_time", todayStart)
        .lt("check_in_time", trDayStartIso(shiftDay(todayKey, 1)))
        .is("leave_request_id", null)
        .is("public_holiday_id", null)
        .order("check_in_time", { ascending: true })
        .range(from, to);
      if (targetBranchId) q = q.eq("branch_id", targetBranchId);
      return q;
    },
  );

  const [sessions, cargoLogs, scans, putaways, stocks, transfers, cargoRecords, attendance] = await Promise.all([
    sessionsP, cargoLogsP, scansP, putawayP, stocksP, transfersP, cargoRecordsP, attendanceP,
  ]);

  // Transfer kalemleri: yalnızca son 30 günün tamamlanan transferleri.
  const completedIds = transfers
    .filter((t) => normalize(t.status) === "TAMAMLANDI")
    .map((t) => t.id);
  type ItemRow = { transfer_id: string; sent_qty: number | null; received_qty: number | null };
  const items: ItemRow[] = [];
  for (let i = 0; i < completedIds.length; i += 80) {
    const chunk = completedIds.slice(i, i + 80);
    items.push(
      ...(await fetchAll<ItemRow>((from, to) =>
        db
          .from("transfer_items")
          .select("transfer_id, sent_qty, received_qty")
          .in("transfer_id", chunk)
          .order("id", { ascending: true })
          .range(from, to),
      )),
    );
  }

  // ---- Günlük akış (14 gün) ----
  const dayFmt = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "short" });
  const wdFmt = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", weekday: "short" });
  const days = new Map<string, ThroughputDay>();
  for (let i = 0; i < WINDOW_DAYS; i++) {
    const key = shiftDay(windowStartKey, i);
    const d = new Date(`${key}T00:00:00Z`);
    days.set(key, { date: key, label: dayFmt.format(d), weekday: wdFmt.format(d), parcels: 0, transferScans: 0, putaways: 0 });
  }
  const sessionIds = new Set(sessions.map((s) => s.id));
  for (const log of cargoLogs) {
    if (targetBranchId && !sessionIds.has(log.session_id)) continue;
    const day = days.get(trDayKey(log.scanned_at));
    if (day) day.parcels += 1;
  }
  let success7 = 0;
  let failed7 = 0;
  const sevenStartMs = Date.parse(sevenStart);
  for (const s of scans) {
    const ok = (s.status || "").toUpperCase() === "SUCCESS";
    const isAdd = (s.scan_type || "").toUpperCase() === "ADD";
    if (ok && isAdd) {
      const day = days.get(trDayKey(s.created_at));
      if (day) day.transferScans += s.scanned_qty || 1;
    }
    if (Date.parse(s.created_at) >= sevenStartMs) {
      if (ok) success7 += 1;
      else failed7 += 1;
    }
  }
  for (const p of putaways) {
    const day = days.get(trDayKey(p.created_at));
    if (day) day.putaways += 1;
  }

  // ---- Envanter ----
  const branchInfo = new Map(opts.branches.map((b) => [b.id, b]));
  const skuSet = new Set<string>();
  const locSet = new Set<string>();
  const perBranch = new Map<string, { qty: number; sku: Set<string> }>();
  let totalQty = 0;
  let locatedRows = 0;
  const addressedBranches = new Set<string>();
  for (const s of stocks) {
    const qty = s.quantity || 0;
    totalQty += qty;
    skuSet.add(s.product_id);
    const loc = (s.shelf_location || "").trim();
    if (loc) {
      locatedRows += 1;
      addressedBranches.add(s.branch_id);
      locSet.add(`${s.branch_id}:${loc}`);
    }
    const entry = perBranch.get(s.branch_id) || { qty: 0, sku: new Set<string>() };
    entry.qty += qty;
    entry.sku.add(s.product_id);
    perBranch.set(s.branch_id, entry);
  }
  const addressingRows = stocks.filter((s) => addressedBranches.has(s.branch_id)).length;
  const byBranch: BranchStock[] = Array.from(perBranch.entries())
    .map(([id, v]) => ({
      id,
      name: branchInfo.get(id)?.name || "Bilinmeyen lokasyon",
      type: branchInfo.get(id)?.type || "Şube",
      qty: v.qty,
      sku: v.sku.size,
    }))
    .sort((a, b) => b.qty - a.qty);

  // ---- Transfer performansı (30 gün) ----
  let completed = 0;
  let cancelled = 0;
  let leadSum = 0;
  let leadN = 0;
  let staleOpen = 0;
  for (const t of transfers) {
    const st = normalize(t.status);
    if (st === "TAMAMLANDI") {
      completed += 1;
      const end = Date.parse(t.last_activity_at || t.shipped_at || "");
      const start = Date.parse(t.created_at);
      if (Number.isFinite(end) && Number.isFinite(start) && end >= start) {
        leadSum += (end - start) / 3_600_000;
        leadN += 1;
      }
    } else if (st === "IPTAL") {
      cancelled += 1;
    } else if (now - Date.parse(t.last_activity_at || t.created_at) > 48 * 3_600_000) {
      staleOpen += 1;
    }
  }
  // Varışta hiç kalem sayılmadan kapanan transferler doğruluk hesabını bozmasın.
  const receivedByTransfer = new Map<string, number>();
  for (const it of items) {
    receivedByTransfer.set(it.transfer_id, (receivedByTransfer.get(it.transfer_id) || 0) + Number(it.received_qty ?? 0));
  }
  const countedIds = new Set(Array.from(receivedByTransfer).filter(([, r]) => r > 0).map(([id]) => id));
  const uncounted = receivedByTransfer.size - countedIds.size;
  let lines = 0;
  let matchedLines = 0;
  let sentQty = 0;
  let receivedQty = 0;
  for (const it of items) {
    if (!countedIds.has(it.transfer_id)) continue;
    const sent = Number(it.sent_qty ?? 0);
    const rec = Number(it.received_qty ?? 0);
    lines += 1;
    sentQty += sent;
    receivedQty += rec;
    if (sent === rec) matchedLines += 1;
  }

  return {
    windowDays: WINDOW_DAYS,
    throughput: Array.from(days.values()),
    inventory: {
      totalQty,
      skuCount: skuSet.size,
      rowCount: stocks.length,
      locationCount: locSet.size,
      locatedRows,
      addressingRows,
      byBranch,
    },
    transfers30: {
      total: transfers.length,
      completed,
      cancelled,
      open: transfers.length - completed - cancelled,
      avgLeadHours: leadN ? Math.round((leadSum / leadN) * 10) / 10 : null,
      counted: countedIds.size,
      uncounted,
      lines,
      matchedLines,
      sentQty,
      receivedQty,
    },
    scanQuality7d: { success: success7, failed: failed7 },
    exceptions: {
      missingAddress7d: cargoRecords.filter((r) => r.missing_address === true).length,
      returns7d: cargoRecords.filter((r) => r.is_returned === true).length,
      scanFailures7d: failed7,
      staleOpenTransfers: staleOpen,
      uncountedTransfers30d: uncounted,
      activeCargoSessions: sessions.filter((s) => s.status === "ACTIVE").length,
    },
    workforce: {
      checkedInToday: attendance.filter((a) => a.check_in_time).length,
      onSiteNow: attendance.filter((a) => a.check_in_time && !a.check_out_time).length,
    },
  };
}

function normalize(status: string | null) {
  const s = (status || "").toLocaleUpperCase("tr-TR").replace(/İ/g, "I");
  if (s === "COMPLETED" || s === "TAMAMLANDI") return "TAMAMLANDI";
  if (s === "IPTAL" || s === "CANCELLED" || s === "REJECTED") return "IPTAL";
  return s;
}
