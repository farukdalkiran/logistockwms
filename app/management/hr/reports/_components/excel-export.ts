import * as XLSX from "xlsx";
import { months, type ProfileData } from "./helpers";

// Aylık Excel çıktısında kayıt bulunmayan hafta içlerini de boş puantaj satırı olarak gösterir.
export function writeMonthlyAttendanceExcel(
  profile: ProfileData,
  rawRecordsForExcel: any[],
  selectedMonth: number,
  selectedYear: number,
  fullHolidayDates: string[] = [],
) {
  const rawBranchName = profile.branch_name || "Merkez Depo";
  const displayBranchName =
    rawBranchName.toUpperCase() === "IST-DEPO"
      ? "Online Depo"
      : rawBranchName;

  const empMap: {
    [key: string]: {
      full_name: string;
      employment_date?: string | null;
      records: any[];
    };
  } = {};

  rawRecordsForExcel.forEach((record: any) => {
    const employee = record.employees;
    if (!employee?.id) return;
    const empId = employee.id;
    if (!empMap[empId]) {
      empMap[empId] = {
        full_name: employee.full_name || "İsimsiz Personel",
        employment_date: employee.employment_date,
        records: [],
      };
    }
    empMap[empId].records.push(record);
  });

  const wb = XLSX.utils.book_new();
  const borderStyle = {
    top: { style: "thin", color: { rgb: "000000" } },
    bottom: { style: "thin", color: { rgb: "000000" } },
    left: { style: "thin", color: { rgb: "000000" } },
    right: { style: "thin", color: { rgb: "000000" } },
  };
  const headerStyle = {
    font: { bold: true, color: { rgb: "FFFFFF" } },
    fill: { fgColor: { rgb: "0F172A" } },
    border: borderStyle,
    alignment: { horizontal: "center", vertical: "center" },
  };
  const cellStyle = {
    border: borderStyle,
    alignment: { horizontal: "center", vertical: "center" },
  };
  const missingStyle = {
    ...cellStyle,
    font: { bold: true, color: { rgb: "DC3545" } },
    fill: { fgColor: { rgb: "FEE2E2" } },
  };
  const titleStyle = {
    font: { bold: true, sz: 14, color: { rgb: "DC3545" } },
  };
  const boldStyle = { font: { bold: true } };

  const dateKey = (value: string | Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(value));

  const monthStart = new Date(Date.UTC(selectedYear, selectedMonth, 1));
  const monthEnd = new Date(Date.UTC(selectedYear, selectedMonth + 1, 0));
  const todayKey = dateKey(new Date());
  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const currentMonthKey = todayKey.slice(0, 7);
  const lastDay = selectedMonthKey === currentMonthKey
    ? Math.min(monthEnd.getUTCDate(), Number(todayKey.slice(8, 10)))
    : monthEnd.getUTCDate();
  const fullHolidaySet = new Set(fullHolidayDates);

  Object.keys(empMap).forEach((empId) => {
    const empData = empMap[empId];
    let totalWorkHours = 0;
    let totalLeaves = 0;
    let totalReports = 0;

    const recordsByDate = new Map<string, any>();
    empData.records.forEach((record) => {
      if (!record.check_in_time) return;
      const key = dateKey(record.check_in_time);
      // Aynı güne ait birden fazla hareket varsa Excel'de hepsini koru.
      const current = recordsByDate.get(key) || [];
      current.push(record);
      recordsByDate.set(key, current);
    });

    const employmentDate = empData.employment_date
      ? dateKey(`${empData.employment_date}T12:00:00+03:00`)
      : null;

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
      new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }),
    ]);
    sheetData.push([]);
    sheetData.push([
      "Tarih",
      "Giriş Saati",
      "Çıkış Saati",
      "Net Çalışma (Saat)",
      "Mola (Saat)",
      "Durum / Açıklama",
    ]);

    let missingRowCount = 0;
    for (let day = 1; day <= lastDay; day++) {
      const date = new Date(Date.UTC(selectedYear, selectedMonth, day));
      const weekday = date.getUTCDay();
      if (weekday === 0 || weekday === 6) continue;

      const key = `${selectedMonthKey}-${String(day).padStart(2, "0")}`;
      if (employmentDate && key < employmentDate) continue;
      if (fullHolidaySet.has(key)) continue;

      const dateLabel = new Date(`${key}T12:00:00+03:00`).toLocaleDateString(
        "tr-TR",
        { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric" },
      );
      const dayRecords = recordsByDate.get(key);

      if (!dayRecords?.length) {
        sheetData.push([dateLabel, "", "", "", "", "Eksik Gün"]);
        missingRowCount++;
        continue;
      }

      dayRecords.forEach((rec: any) => {
        const dIn = new Date(rec.check_in_time);
        const dOut = rec.check_out_time ? new Date(rec.check_out_time) : null;
        const timeIn = dIn.toLocaleTimeString("tr-TR", {
          timeZone: "Europe/Istanbul",
          hour: "2-digit",
          minute: "2-digit",
        });
        const timeOut = dOut
          ? dOut.toLocaleTimeString("tr-TR", {
              timeZone: "Europe/Istanbul",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "";

        let statusStr = "Normal Mesai";
        if (rec.status?.startsWith("LEAVE_")) {
          statusStr = rec.status.replace("LEAVE_", "").replace(/_/g, " ");
          if (statusStr.includes("RAPOR")) totalReports++;
          else totalLeaves++;
        } else if (rec.status?.includes("MANUAL")) {
          statusStr = "Düzeltilmiş Mesai";
        }

        const incomplete = !rec.check_in_time || !rec.check_out_time;
        if (incomplete && !rec.status?.startsWith("LEAVE_")) {
          statusStr = "Giriş/Çıkış Bulunamadı";
          missingRowCount++;
        }

        const workH = rec.working_hours || 0;
        totalWorkHours += workH;
        const isLeave = rec.status?.startsWith("LEAVE_");

        sheetData.push([
          dateLabel,
          isLeave ? "-" : timeIn,
          isLeave ? "-" : timeOut,
          workH,
          rec.break_hours || 0,
          statusStr,
        ]);
      });
    }

    const tableEndRow = sheetData.length;
    sheetData.push([]);
    sheetData.push(["AYLIK TOPLAM İSTATİSTİKLER"]);
    sheetData.push(["Toplam Net Çalışma (Saat):", totalWorkHours.toFixed(2)]);
    sheetData.push(["Kullanılan İzin (Gün):", totalLeaves]);
    sheetData.push(["Kullanılan Rapor (Gün):", totalReports]);
    sheetData.push(["Eksik / Kontrol Gerektiren Gün:", missingRowCount]);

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

    for (const key in ws) {
      if (key.startsWith("!")) continue;
      const cell = ws[key];
      const col = key.replace(/[0-9]/g, "");
      const row = parseInt(key.replace(/\D/g, ""));
      if (row === 1 && col === "A") cell.s = titleStyle;
      if (row === 2 || row === 3) {
        if (col === "A" || col === "C") cell.s = boldStyle;
      }
      if (row === 5) cell.s = headerStyle;
      if (row > 5 && row <= tableEndRow) {
        const rowStatus = ws[`F${row}`]?.v;
        const isMissingRow =
          rowStatus === "Eksik Gün" ||
          rowStatus === "Giriş/Çıkış Bulunamadı";
        cell.s = isMissingRow ? missingStyle : cellStyle;
      }
      if (row >= sheetData.length - 4 && col === "A") cell.s = boldStyle;
    }

    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  });

  const fileName = `Peeraj_${displayBranchName.replace(/ /g, "_")}_${months[selectedMonth]}_${selectedYear}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
