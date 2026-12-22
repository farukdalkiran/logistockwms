import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

type ActivityRow = {
  employee_id: string;
  action_type: string;
};

type PickerTransferRow = {
  picker_employee_id: string | null;
  transfer_items: Array<{ sent_qty: number | null; received_qty: number | null }> | null;
};

type OperationalStats = {
  transfersCreated: number;
  transfersCompleted: number;
  pickerTransfers: number;
  transferLines: number;
  sentUnits: number;
  receivedUnits: number;
  manualScanCompleted: number;
  countExports: number;
  putawayEvents: number;
  pickingEvents: number;
  boxUploads: number;
  boxDeletes: number;
};

async function fetchRows<T>(createQuery: (from: number, to: number) => any): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < 20_000; from += 1_000) {
    const { data, error } = await createQuery(from, from + 999);
    if (error) throw new Error(error.message || "Operasyon özeti alınamadı.");
    const page = (data || []) as T[];
    rows.push(...page);
    if (page.length < 1_000) return rows;
  }
  return rows;
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { data: hasAccess } = await supabase.rpc("wms_can_access_management_route", { requested_path: "/management/hr" });
  if (hasAccess !== true) {
    return NextResponse.json({ error: "Bu alana erişim yetkiniz yok." }, { status: 403 });
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role,branch_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return NextResponse.json({ error: "Profil bulunamadı." }, { status: 403 });
  }

  const branchId = (profile.branch_id as string | null) ?? null;
  const isGlobalManager = profile.role === "Developer" || profile.role === "Admin";
  if (!branchId && !isGlobalManager) {
    return NextResponse.json({ error: "Bu alana erişim yetkiniz yok." }, { status: 403 });
  }

  let employeesQuery = supabase.from("employees")
    .select("id")
    .eq("is_active", true);
  if (branchId && branchId !== "GLOBAL") {
    employeesQuery = employeesQuery.eq("branch_id", branchId);
  }
  const { data: employees, error: employeeError } = await employeesQuery;
  if (employeeError) {
    return NextResponse.json({ error: "Personel kapsamı alınamadı." }, { status: 500 });
  }

  const employeeIds = (employees || []).map(employee => employee.id as string);
  if (!employeeIds.length) return NextResponse.json({ performance: {} });

  const recentSince = new Date(Date.now() - 90 * 86_400_000).toISOString();

  try {
    const [activityRows, transferRows] = await Promise.all([
      fetchRows<ActivityRow>((from, to) => supabase.from("transaction_logs")
        .select("employee_id,action_type")
        .in("employee_id", employeeIds)
        .gte("created_at", recentSince)
        .order("created_at", { ascending: false })
        .range(from, to)),
      fetchRows<PickerTransferRow>((from, to) => supabase.from("transfers")
        .select("picker_employee_id,transfer_items(sent_qty,received_qty)")
        .in("picker_employee_id", employeeIds)
        .gte("created_at", recentSince)
        .order("created_at", { ascending: false })
        .range(from, to)),
    ]);

    const performance: Record<string, OperationalStats> = {};
    for (const employeeId of employeeIds) {
      performance[employeeId] = {
        transfersCreated: 0,
        transfersCompleted: 0,
        pickerTransfers: 0,
        transferLines: 0,
        sentUnits: 0,
        receivedUnits: 0,
        manualScanCompleted: 0,
        countExports: 0,
        putawayEvents: 0,
        pickingEvents: 0,
        boxUploads: 0,
        boxDeletes: 0,
      };
    }

    for (const row of activityRows) {
      const stats = performance[row.employee_id];
      if (!stats) continue;
      switch (row.action_type) {
        case "EXCEL_TRANSFER_CREATED":
        case "EXCEL_TRANSFER_MERGED_CREATED":
          stats.transfersCreated += 1;
          break;
        case "TRANSFER_OUTBOUND_COMPLETE":
          stats.transfersCompleted += 1;
          break;
        case "MANUAL_SCAN_COMPLETED":
          stats.manualScanCompleted += 1;
          break;
        case "TRANSFER_EXCEL_EXPORT":
          stats.countExports += 1;
          break;
        case "INVENTORY_PUTAWAY":
          stats.putawayEvents += 1;
          break;
        case "INVENTORY_PICKING":
          stats.pickingEvents += 1;
          break;
        case "BOX_BULK_UPLOAD":
          stats.boxUploads += 1;
          break;
        case "BOX_DELETED":
          stats.boxDeletes += 1;
          break;
        default:
          break;
      }
    }

    for (const row of transferRows) {
      if (!row.picker_employee_id) continue;
      const stats = performance[row.picker_employee_id];
      if (!stats) continue;
      stats.pickerTransfers += 1;
      for (const item of row.transfer_items || []) {
        stats.transferLines += 1;
        stats.sentUnits += Math.max(0, Number(item.sent_qty) || 0);
        stats.receivedUnits += Math.max(0, Number(item.received_qty) || 0);
      }
    }

    return NextResponse.json({ performance });
  } catch (error) {
    console.error("[HR_OPERATIONAL_HIGHLIGHTS]", error);
    return NextResponse.json({ error: "Operasyon istatistikleri şu an alınamıyor." }, { status: 500 });
  }
}
