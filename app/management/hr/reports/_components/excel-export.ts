import * as XLSX from "xlsx";
import { months, type ProfileData } from "./helpers";

// EXCEL ÇIKTI MOTORU (Her Kişi Ayrı Sheet, IST-DEPO Şartı ve Tablo Kenarlıkları)
// Çağıran taraf doğrulama ve toast bildirimlerinden sorumludur; hata durumunda fırlatır.
export function writeMonthlyAttendanceExcel(
  profile: ProfileData,
  rawRecordsForExcel: any[],
  selectedMonth: number,
  selectedYear: number,
) {
  const rawBranchName = profile.branch_name || "Merkez Depo";
  const displayBranchName =
    rawBranchName.toUpperCase() === "IST-DEPO"
      ? "Online Depo"
      : rawBranchName;

  const empMap: { [key: string]: { full_name: string; records: any[] } } =
    {};
  rawRecordsForExcel.forEach((record: any) => {
    const empId = record.employees.id;
    if (!empMap[empId])
      empMap[empId] = {
        full_name: record.employees.full_name,
        records: [],
      };
    empMap[empId].records.push(record);
  });

  const wb = XLSX.utils.book_new();

  // --- WMS ENDÜSTRİYEL EXCEL STİLLERİ ---
  const borderStyle = {
    top: { style: "thin", color: { rgb: "000000" } },
    bottom: { style: "thin", color: { rgb: "000000" } },
    left: { style: "thin", color: { rgb: "000000" } },
    right: { style: "thin", color: { rgb: "000000" } },
  };

  const headerStyle = {
    font: { bold: true, color: { rgb: "FFFFFF" } },
    fill: { fgColor: { rgb: "0F172A" } }, // WMS Lacivert Arka Plan
    border: borderStyle,
    alignment: { horizontal: "center", vertical: "center" },
  };

  const cellStyle = {
    border: borderStyle,
    alignment: { horizontal: "center", vertical: "center" },
  };

  const titleStyle = {
    font: { bold: true, sz: 14, color: { rgb: "DC3545" } },
  };
  const boldStyle = { font: { bold: true } };
  // ------------------------------------

  Object.keys(empMap).forEach((empId) => {
    const empData = empMap[empId];
    let totalWorkHours = 0;
    let totalLeaves = 0;
    let totalReports = 0;

    const sheetData: any[] = [];

    sheetData.push(["PEERAJ BRANDS MESAİ & PUANTAJ FORMU"]);
    sheetData.push([
      "Personel:",
      empData.full_name,
      "Dönem:",
      `${months[selectedMonth]} ${selectedYear}`,
    ]);
    sheetData.push([
      "Şube:",
      displayBranchName,
      "Oluşturulma:",
      new Date().toLocaleDateString("tr-TR"),
    ]);
    sheetData.push([]);

    // Tablo Başlıkları (Satır 5)
    sheetData.push([
      "Tarih",
      "Giriş Saati",
      "Çıkış Saati",
      "Net Çalışma (Saat)",
      "Mola (Saat)",
      "Durum / Açıklama",
    ]);

    empData.records.forEach((rec) => {
      const dIn = new Date(rec.check_in_time);
      const dOut = rec.check_out_time ? new Date(rec.check_out_time) : null;

      const dateStr = dIn.toLocaleDateString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      const timeIn = dIn.toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const timeOut = dOut
        ? dOut.toLocaleTimeString("tr-TR", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "-";

      let statusStr = "Normal Mesai";
      if (rec.status.startsWith("LEAVE_")) {
        statusStr = rec.status.replace("LEAVE_", "").replace(/_/g, " ");
        if (statusStr.includes("RAPOR")) totalReports++;
        else totalLeaves++;
      } else if (rec.status.includes("MANUAL")) {
        statusStr = "Düzeltilmiş Mesai";
      }

      const workH = rec.working_hours || 0;
      totalWorkHours += workH;

      sheetData.push([
        dateStr,
        statusStr.includes("İZİN") || statusStr.includes("RAPOR")
          ? "-"
          : timeIn,
        statusStr.includes("İZİN") || statusStr.includes("RAPOR")
          ? "-"
          : timeOut,
        workH,
        rec.break_hours || 0,
        statusStr,
      ]);
    });

    sheetData.push([]);
    sheetData.push(["AYLIK TOPLAM İSTATİSTİKLER"]);
    sheetData.push([
      "Toplam Net Çalışma (Saat):",
      totalWorkHours.toFixed(2),
    ]);
    sheetData.push(["Kullanılan İzin (Gün):", totalLeaves]);
    sheetData.push(["Kullanılan Rapor (Gün):", totalReports]);

    const safeSheetName = empData.full_name
      .substring(0, 31)
      .replace(/[\\/?*\[\]]/g, "");
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws["!cols"] = [
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 20 },
      { wch: 15 },
      { wch: 30 },
    ];

    // --- EXCEL HÜCRE STİLLERİNİ UYGULAMA BÖLÜMÜ ---
    for (const key in ws) {
      if (key.startsWith("!")) continue; // Meta dataları geç

      const cell = ws[key];
      const col = key.replace(/[0-9]/g, "");
      const row = parseInt(key.replace(/\D/g, ""));

      // Ana Başlık
      if (row === 1 && col === "A") cell.s = titleStyle;

      // Alt Başlıklar (Kalın)
      if (row === 2 || row === 3) {
        if (col === "A" || col === "C") cell.s = boldStyle;
      }

      // Tablo Başlıkları
      if (row === 5) cell.s = headerStyle;

      // Tablo İçerik Hücreleri (Kenarlıklı)
      if (row > 5 && row <= 5 + empData.records.length) {
        cell.s = cellStyle;
      }

      // Alt İstatistik Alanı (Kalın)
      if (row >= 5 + empData.records.length + 2) {
        if (col === "A") cell.s = boldStyle;
      }
    }

    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  });

  const fileName = `Peeraj_${displayBranchName.replace(/ /g, "_")}_${months[selectedMonth]}_${selectedYear}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
