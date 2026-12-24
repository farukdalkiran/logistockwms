import {
  getProcessedExportData,
  getExactOriginalExportData,
} from "@/app/actions/aras-integration";
import {
  ORIGINAL_COLUMNS,
  downloadCsv,
  errorFrom,
  hasFailure,
  normalizeResult,
} from "./helpers";

/** Çıktı verisini çeker ve dosyayı indirir; dışa aktarılan kayıt sayısını döndürür. */
export async function runExport(
  mode: "short" | "original",
  selectedFileId: string,
): Promise<number> {
  const result =
    mode === "short"
      ? await getProcessedExportData(selectedFileId)
      : await getExactOriginalExportData(selectedFileId);
  if (hasFailure(result))
    throw new Error(errorFrom(result, "Dışa aktarma başarısız."));
  const data = normalizeResult<Record<string, unknown> | unknown[]>(result);
  if (!data.length) throw new Error("Dışa aktarılacak veri bulunamadı.");
  const stamp = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Europe/Istanbul",
  });
  const target = selectedFileId || "TUMU";
  if (mode === "short") {
    downloadCsv(
      `KARGO_CIKTI_${target}_${stamp}.csv`,
      ["Delivery Number", "Takip Numarası / Eksik Bilgi Nedeni"],
      data.map((row) =>
        Array.isArray(row)
          ? [row[0], row[1]]
          : [
              row.delivery_number ?? row["Delivery Number"],
              row.aras_tracking_number ?? row["Aras Takip No"],
            ],
      ),
    );
  } else {
    // XLSX kitaplığını yalnızca kullanıcı toplu çıktı aldığında yükle.
    const XLSX = await import("xlsx");
    const headers = ORIGINAL_COLUMNS.map(([title]) => title);
    const rows = data.map((row) =>
      Array.isArray(row)
        ? row
        : ORIGINAL_COLUMNS.map(([title, key]) => row[key] ?? row[title] ?? ""),
    );
    const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    sheet["!cols"] = headers.map((header) => ({
      wch: Math.min(32, Math.max(13, header.length + 3)),
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Kargo Gönderileri");
    XLSX.writeFile(workbook, `TOPLU_KARGO_EXCEL_${target}_${stamp}.xlsx`, {
      compression: true,
    });
  }
  return data.length;
}
