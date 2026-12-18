'use server'

import { createClient } from '@/lib/supabase/server';
import type { DeviceClientInfo } from '@/lib/device-identity';
import { runAttendanceScan, type ScanAction, type ScanResult } from '@/lib/attendance/scan-core';
import { SYSTEM_TEST_EMPLOYEE_ID } from '@/lib/attendance/shift-rules';
import { gapCount, gapDescription, gapToday } from '@/lib/attendance/monthly-gaps';
import { loadMonthlyGaps } from '@/lib/attendance/load-monthly-gaps';

const GLOBAL_ROLES = new Set(['Developer', 'Admin']);

export type AttendanceScanResponse = ScanResult & {
  /** Bu ay eksik gün/çıkış varsa personele gösterilecek uyarı. */
  warning?: string;
};

/**
 * Oturumun mesai şube kapsamını sunucuda belirler. İstemcinin gönderdiği şube
 * bilgisine güvenilmez: şubeli hesap yalnızca kendi şubesinde okutma yapar.
 */
async function resolveScanScope(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: 'MESAİ TERMİNALİ OTURUMU DOĞRULANAMADI' } as const;

  const { data: profile, error: profileError } = await supabase
    .from('profiles').select('role, branch_id').eq('id', user.id).maybeSingle();
  if (profileError || !profile) return { error: 'TERMİNAL PROFİLİ BULUNAMADI' } as const;

  const branchId: string | null = profile.branch_id && profile.branch_id !== 'GLOBAL' ? profile.branch_id : null;
  if (!branchId && !GLOBAL_ROLES.has(String(profile.role)) && profile.branch_id !== 'GLOBAL') {
    return { error: 'BU TERMİNAL İÇİN ŞUBE ATAMASI GEREKİYOR' } as const;
  }
  return { scopeBranchId: branchId } as const;
}

async function deviceResolver(deviceInfo: DeviceClientInfo | undefined) {
  if (!deviceInfo) return undefined;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) return undefined;
  const [{ createClient: createAdminClient }, { ensureDeviceIdentity }] = await Promise.all([
    import('@supabase/supabase-js'),
    import('@/lib/device-tracking-server'),
  ]);
  // Service role yalnızca cihaz kimliği kaydı için, doğrulanmış oturumda kullanılır.
  const admin = createAdminClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
  return (branchId: string | null) => ensureDeviceIdentity(admin, branchId, deviceInfo);
}

async function monthlyGapWarning(supabase: Awaited<ReturnType<typeof createClient>>, employeeId: string) {
  if (employeeId === SYSTEM_TEST_EMPLOYEE_ID) return undefined;
  try {
    const { data: employee, error } = await supabase
      .from('employees').select('id, employment_date, is_active').eq('id', employeeId).maybeSingle();
    if (error || !employee) throw error ?? new Error('Personel bulunamadı');
    const gaps = (await loadMonthlyGaps(supabase, [employee], gapToday()))[employeeId];
    if (gaps && gapCount(gaps)) return `${gapCount(gaps)} eksik kayıt · ${gapDescription(gaps)}. Yöneticinize bildiriniz.`;
    return undefined;
  } catch (gapError) {
    console.error('[WMS_SCAN_GAPS]', gapError);
    return 'Eksik mesai kontrolü şu an yapılamadı.';
  }
}

/**
 * Mesai terminali okutması. İmza geriye uyumludur; üçüncü parametre (şube)
 * artık yalnızca bilgi amaçlıdır, kapsam sunucudaki profilden gelir.
 */
export async function processAttendanceScan(
  scannedCode: string,
  actionType: ScanAction,
  _clientBranchId?: string | null,
  deviceInfo?: DeviceClientInfo,
): Promise<AttendanceScanResponse> {
  if (!scannedCode || !/^\d{5}$/.test(scannedCode)) {
    return { success: false, code: 'INVALID_ID', message: 'LÜTFEN 5 HANELİ KİMLİK NUMARANIZI GİRİNİZ!' };
  }

  const supabase = await createClient();
  try {
    const scope = await resolveScanScope(supabase);
    if ('error' in scope) return { success: false, code: 'SYSTEM_ERROR', message: scope.error ?? 'OTURUM HATASI' };

    const result = await runAttendanceScan({
      db: supabase,
      employeeId: scannedCode,
      action: actionType,
      scopeBranchId: scope.scopeBranchId,
      resolveDevice: await deviceResolver(deviceInfo),
    });
    if (!result.success) return result;
    return { ...result, warning: await monthlyGapWarning(supabase, scannedCode) };
  } catch (error) {
    console.error('[WMS_ATTENDANCE_SCAN]', error);
    return { success: false, code: 'SYSTEM_ERROR', message: 'SİSTEMSEL HATA: KAYIT TAMAMLANAMADI, LÜTFEN TEKRAR DENEYİN' };
  }
}
