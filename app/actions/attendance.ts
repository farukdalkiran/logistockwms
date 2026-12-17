'use server'

import { createClient } from '@/lib/supabase/server';
import { headers } from 'next/headers';

// Yardımcı Fonksiyon: Saati bir sonraki 15 dakikalık dilime (tavana) yuvarlar
function roundToNext15Minutes(date: Date): Date {
  const newDate = new Date(date);
  const minutes = newDate.getMinutes();
  const remainder = minutes % 15;
  
  if (remainder > 0) {
    newDate.setMinutes(minutes + (15 - remainder));
  }
  newDate.setSeconds(0);
  newDate.setMilliseconds(0);
  
  return newDate;
}

// Yardımcı Fonksiyon: Güvenli YYYY-MM-DD formatlayıcı (Sunucu dilinden bağımsız)
function getTrtYMD(dateObj: Date): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function processAttendanceScan(
  scannedCode: string, 
  actionType: 'IN' | 'OUT',
  branchId: string | null,
  deviceInfo?: import("@/lib/device-identity").DeviceClientInfo
) {
  if (!scannedCode || !/^\d{5}$/.test(scannedCode)) {
    return { success: false, message: 'LÜTFEN 5 HANELİ KİMLİK NUMARANIZI GİRİNİZ!' };
  }

  const empId = scannedCode;
  const supabase = await createClient();

  try {
    // Mesai taraması yalnızca kayıtlı Windows masaüstü iş istasyonlarından yapılabilir.
    // Kontrol sunucu tarafında uygulanır; yalnızca arayüzde buton gizlemekle yetinilmez.
    const requestHeaders = await headers();
    const userAgent = requestHeaders.get('user-agent') || '';
    const mobileClientHint = requestHeaders.get('sec-ch-ua-mobile') === '?1';
    const mobileOrTabletUserAgent = /Android|iPhone|iPad|iPod|Mobile|Tablet|IEMobile|Opera Mini/i.test(userAgent);
    const reportedMobileDevice = deviceInfo?.deviceType === 'mobile' || deviceInfo?.deviceType === 'tablet';
    const reportedNonWindowsDevice = Boolean(deviceInfo) &&
      (deviceInfo?.deviceType !== 'desktop' || !/^windows$/i.test(deviceInfo?.osName || ''));
    const isWindowsDesktop = /Windows NT/i.test(userAgent) &&
      !mobileClientHint && !mobileOrTabletUserAgent &&
      !reportedMobileDevice && !reportedNonWindowsDevice;

    if (!isWindowsDesktop) {
      return {
        success: false,
        message: 'MESAİ GİRİŞİ VE ÇIKIŞI YALNIZCA DEPOYA AİT WINDOWS MASAÜSTÜ CİHAZLARINDAN YAPILABİLİR. LÜTFEN DEPO TERMİNALİNİ KULLANIN.'
      };
    }

    const { data: employee, error: empError } = await supabase
      .from('employees')
      .select('id, full_name, branch_id, is_active')
      .eq('id', empId) 
      .eq('is_active', true)
      .single();

    if (empError || !employee) {
      return { success: false, message: 'GEÇERSİZ VEYA PASİF PERSONEL KİMLİĞİ' };
    }

    if (branchId && employee.branch_id !== branchId) {
      return { 
        success: false, 
        message: 'GÜVENLİK İHLALİ: PERSONEL BU ŞUBEYE KAYITLI DEĞİL!' 
      };
    }

    const activeBranchId = branchId || employee.branch_id;
    const now = new Date();
    
    // ⚠️ Vercel Bağımsız TRT Gece Yarısı ve "TAVAN LİMİT" Hesaplaması
    const trDateNow = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
    
    // 1. Bugünün Başlangıcı (Alt Sınır)
    const startOfDayTrt = new Date(`${getTrtYMD(trDateNow)}T00:00:00+03:00`).toISOString();
    
    // 2. Yarının Başlangıcı (Üst Sınır) - İleri tarihli izinlerin bugünü bozmaması için!
    trDateNow.setDate(trDateNow.getDate() + 1);
    const startOfTomorrowTrt = new Date(`${getTrtYMD(trDateNow)}T00:00:00+03:00`).toISOString();

    const actualTime = now.toISOString();
    const roundedTime = roundToNext15Minutes(now);
    const roundedTimeIso = roundedTime.toISOString();

    // ==========================================
    // MESAİ GİRİŞ (IN) OPERASYONU
    // ==========================================
    if (actionType === 'IN') {
      
      // Önceki günlerin eksik çıkışlarına dokunma; yalnızca bugünkü kayıt girişe engeldir.
      // ⚠️ GÜNDE 1 KAYIT KURALI FİXİ: Sadece bugünü tarar, ileri tarihli (yıllık izin) kayıtları görmezden gelir!
      const { data: existingTodayIn, error: existingError } = await supabase
        .from('attendance')
        .select('id')
        .eq('employee_id', employee.id)
        .gte('check_in_time', startOfDayTrt)
        .lt('check_in_time', startOfTomorrowTrt)
        .not('status', 'like', 'LEAVE_%') // Leave-only credits are NOT real punches.
        .limit(1)
        .maybeSingle();

      if (existingError) throw existingError;
      if (existingTodayIn) {
        return { 
          success: false, 
          message: `HATA: ${employee.full_name.toUpperCase()} BUGÜN ZATEN BİR KAYIT OLUŞTURMUŞ` 
        };
      }

      // Persist the browser-profile workstation on this exact attendance punch.
      const scanDevice = deviceInfo
        ? await (async () => {
            const [{ createClient: createAdminClient }, { ensureDeviceIdentity }] = await Promise.all([
              import("@supabase/supabase-js"),
              import("@/lib/device-tracking-server"),
            ]);
            const deviceAdmin = createAdminClient(
              process.env.NEXT_PUBLIC_SUPABASE_URL!,
              process.env.SUPABASE_SERVICE_ROLE_KEY!,
              { auth: { autoRefreshToken: false, persistSession: false } }
            );
            return ensureDeviceIdentity(deviceAdmin, activeBranchId, deviceInfo);
          })()
        : null;

      // A half-day leave may coexist with a real 08:00–12:00 or 13:00–17:00
      // shift. Even a full-day approved leave is not a punched time record.
      // We preserve approved absence rows and allow actual scan events through.
      const { error: insertError } = await supabase
        .from('attendance')
        .insert({
          employee_id: employee.id,
          branch_id: activeBranchId,
          check_in_time: actualTime,
          rounded_check_in: roundedTimeIso,
          check_in_device_id: scanDevice?.deviceId ?? null,
          check_in_device_code: scanDevice?.deviceCode ?? null,
          check_in_scan_branch_id: scanDevice?.branchId ?? activeBranchId,
          status: 'ON_TIME'
        });

      if (insertError) throw insertError;

      return { 
        success: true, 
        message: `GİRİŞ BAŞARILI: ${employee.full_name.toUpperCase()}` 
      };
    }

    // ==========================================
    // MESAİ ÇIKIŞ (OUT) OPERASYONU
    // ==========================================
    if (actionType === 'OUT') {
      
      const { data: activeRecord, error: activeError } = await supabase
        .from('attendance')
        .select('id, rounded_check_in')
        .eq('employee_id', employee.id)
        .is('check_out_time', null)
        .gte('check_in_time', startOfDayTrt) // Geçmiş günlerin eksik çıkışları yöneticiye bırakılır.
        .lt('check_in_time', startOfTomorrowTrt)
        .not('status', 'like', 'LEAVE_%')
        .order('check_in_time', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (activeError) throw activeError;
      if (!activeRecord) {
        return { 
          success: false, 
          message: `HATA: ${employee.full_name.toUpperCase()} İÇİN AÇIK MESAİ KAYDI BULUNAMADI` 
        };
      }

      const checkInDate = new Date(activeRecord.rounded_check_in);
      const diffInMilliseconds = roundedTime.getTime() - checkInDate.getTime();
      const totalHoursRounded = diffInMilliseconds / (1000 * 60 * 60);

      const breakHours = totalHoursRounded >= 5 ? 1 : 0; // 08:00–13:00 includes 1h lunch; 4h net work
      const netWorkingHours = Math.max(0, totalHoursRounded - breakHours);

      // The exit may be made from a different workstation than the entry.
      const scanDevice = deviceInfo
        ? await (async () => {
            const [{ createClient: createAdminClient }, { ensureDeviceIdentity }] = await Promise.all([
              import("@supabase/supabase-js"),
              import("@/lib/device-tracking-server"),
            ]);
            const deviceAdmin = createAdminClient(
              process.env.NEXT_PUBLIC_SUPABASE_URL!,
              process.env.SUPABASE_SERVICE_ROLE_KEY!,
              { auth: { autoRefreshToken: false, persistSession: false } }
            );
            return ensureDeviceIdentity(deviceAdmin, activeBranchId, deviceInfo);
          })()
        : null;
      const { error: updateError } = await supabase
        .from('attendance')
        .update({
          check_out_time: actualTime,
          rounded_check_out: roundedTimeIso,
          check_out_device_id: scanDevice?.deviceId ?? null,
          check_out_device_code: scanDevice?.deviceCode ?? null,
          check_out_scan_branch_id: scanDevice?.branchId ?? activeBranchId,
          break_hours: breakHours,
          working_hours: parseFloat(netWorkingHours.toFixed(2))
        })
        .eq('id', activeRecord.id);

      if (updateError) throw updateError;

      return { 
        success: true, 
        message: `ÇIKIŞ BAŞARILI: ${employee.full_name.toUpperCase()} (${netWorkingHours.toFixed(1)} Saat Net Çalışma)` 
      };
    }

    return { success: false, message: 'GEÇERSİZ İŞLEM TİPİ' };

  } catch (error: any) {
    return { 
      success: false, 
      message: `SİSTEMSEL HATA: ${error?.message || 'Bilinmeyen Veritabanı Hatası'}` 
    };
  }
}