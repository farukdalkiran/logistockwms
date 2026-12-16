"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getShipmentsByDeliveryNumber,
  getKargoStats,
  getArasFiles,
  deleteArasFile,
} from "@/app/actions/aras-integration";
import {
  getCargoPanelExistingRecord,
  saveCargoPanelRecord,
  type CargoProcessType,
} from "@/app/actions/aras-panel-v2";
import ExcelUploadDrawer from "./ExcelUploadDrawer";
import DeleteConfirmDialog from "./_components/DeleteConfirmDialog";
import ExcelToolsSection from "./_components/ExcelToolsSection";
import NoticeToast from "./_components/NoticeToast";
import PanelHeader from "./_components/PanelHeader";
import ProcessFormCard from "./_components/ProcessFormCard";
import ProfilesModal from "./_components/ProfilesModal";
import RecipientInfoCard from "./_components/RecipientInfoCard";
import ShipmentLookupCard from "./_components/ShipmentLookupCard";
import { runExport } from "./_components/export-data";
import {
  TEXT_ISSUE,
  TRACKING_PATTERN,
  errorFrom,
  extractNeighborhood,
  fullNameParts,
  hasFailure,
  normalizeResult,
  parseReason,
} from "./_components/helpers";
import type {
  Group,
  Notice,
  Profile,
  Shipment,
  Stats,
} from "./_components/types";

export default function ArasTrackingPanel({
  employeeId,
}: {
  employeeId: string;
}) {
  const [files, setFiles] = useState<Profile[]>([]);
  const [selectedFileId, setSelectedFileId] = useState(""); // "" = tum veritabaninda ara
  const [stats, setStats] = useState<Stats>({
    totalFiles: 0,
    total: 0,
    processed: 0,
    today: 0,
  });
  const [deliveryNo, setDeliveryNo] = useState("");
  const [group, setGroup] = useState<Group | null>(null);
  const [type, setType] = useState<CargoProcessType>("success");
  const [reason, setReason] = useState("address");
  const [trackingNo, setTrackingNo] = useState("");
  const [extraNote, setExtraNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<"short" | "original" | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [wipeConfirmation, setWipeConfirmation] = useState("");
  const [showUploader, setShowUploader] = useState(false);
  const [showProfiles, setShowProfiles] = useState(false);
  const [confirm, setConfirm] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [notice, setNotice] = useState<Notice>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const notificationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback(
    (message: string, kind: "success" | "error" | "info" = "info") => {
      setNotice({ message, type: kind });
      if (notificationTimer.current) clearTimeout(notificationTimer.current);
      notificationTimer.current = setTimeout(() => setNotice(null), 6000);
    },
    [],
  );
  useEffect(
    () => () => {
      if (notificationTimer.current) clearTimeout(notificationTimer.current);
    },
    [],
  );

  const loadFiles = useCallback(async () => {
    try {
      const result = await getArasFiles();
      if (hasFailure(result))
        throw new Error(errorFrom(result, "Dosyalar alınamadı."));
      setFiles(normalizeResult<Profile>(result));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Profiller yüklenemedi.", "error");
    }
  }, [toast]);
  const loadStats = useCallback(async (fileId: string) => {
    try {
      const result = await getKargoStats(fileId);
      if (hasFailure(result)) return;
      const o = (result ?? {}) as Record<string, unknown>;
      setStats({
        totalFiles: Number(o.totalFiles ?? 0),
        total: Number(o.total ?? o.totalRecords ?? 0),
        processed: Number(o.processed ?? 0),
        today: Number(o.today ?? 0),
      });
    } catch {
      /* İstatistik arizasi operasyonu engellemesin. */
    }
  }, []);
  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);
  useEffect(() => {
    void loadStats(selectedFileId);
  }, [loadStats, selectedFileId]);
  const selectedFileName =
    files.find((f) => f.id === selectedFileId)?.filename ??
    "TÜM VERİTABANINDA ÇALIŞ";
  const remaining = Math.max(stats.total - stats.processed, 0);
  const percentage =
    stats.total > 0
      ? Math.min(100, Math.round((stats.processed / stats.total) * 100))
      : 0;
  const names = useMemo(
    () => fullNameParts(group?.primary.customer_name ?? null),
    [group],
  );
  const address = useMemo(() => {
    const a = group?.primary;
    if (!a) return { line: "", location: "", neighborhood: "" };
    return {
      line: [a.street, a.street_2].filter(Boolean).join(", "),
      location: [a.region, a.city, a.postal_code].filter(Boolean).join(" / "),
      neighborhood: extractNeighborhood(a.street, a.street_2),
    };
  }, [group]);

  const copy = useCallback(
    async (value: string, label: string) => {
      if (!value.trim())
        return toast("Kopyalanacak bilgi bulunamadı.", "error");
      try {
        await navigator.clipboard.writeText(value);
        toast(`${label} kopyalandı.`, "success");
      } catch {
        toast("Kopyalama yapılamadı. Tarayıcı iznini kontrol edin.", "error");
      }
    },
    [toast],
  );

  const clearForm = useCallback(() => {
    setGroup(null);
    setDeliveryNo("");
    setType("success");
    setTrackingNo("");
    setReason("address");
    setExtraNote("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const lookup = useCallback(async () => {
    const target = deliveryNo.trim().replace(/\s/g, "");
    if (!/^\d{7,20}$/.test(target))
      return toast("Geçerli Delivery Number okutun.", "error");
    setLoading(true);
    setGroup(null);
    setTrackingNo("");
    setExtraNote("");
    setReason("address");
    try {
      const result = await getShipmentsByDeliveryNumber(target, selectedFileId);
      if (hasFailure(result))
        throw new Error(errorFrom(result, "Gönderi bulunamadı."));
      const records = normalizeResult<Shipment>(result);
      if (!records.length)
        throw new Error("Bu Delivery Number için kayıt bulunamadı.");
      const autoFile = records[0]?.file_id || selectedFileId;
      if (!autoFile)
        throw new Error("Gönderinin bağlı olduğu dosya profili belirlenemedi.");
      if (!selectedFileId && autoFile) setSelectedFileId(autoFile); // Otomatik profil seçimi korunur.
      const related = records.filter(
        (r) => !r.file_id || r.file_id === autoFile,
      );
      const primary = related[0];
      const uniqueSd = [
        ...new Set(
          related
            .map((r) => r.sd_document?.trim())
            .filter((x): x is string => Boolean(x)),
        ),
      ];
      setGroup({
        records: related,
        primary,
        fileId: autoFile,
        count: related.length,
        uniqueSd,
        processed: related.some((r) => r.is_processed_aras === true),
      });

      // Eski veride hata aciklamasi takip alanina yazilmisti: okumada tanı, yeni kayıtta tekrarlama.
      const legacy = primary.aras_tracking_number?.trim() ?? "";
      if (TEXT_ISSUE.test(legacy)) {
        setType("missing");
        setReason("other");
        setExtraNote(legacy);
      } else if (TRACKING_PATTERN.test(legacy.toUpperCase())) {
        setType("success");
        setTrackingNo(legacy);
      } else {
        setType("success");
      }

      const stored = await getCargoPanelExistingRecord(target, autoFile);
      if (stored.success && stored.data) {
        const r = stored.data;
        const nextType: CargoProcessType = r.missing_address
          ? "missing"
          : r.is_returned
            ? "returned"
            : "success";
        setType(nextType);
        if (nextType === "success") {
          const raw = (r.aras_tracking_number ?? "").trim();
          setTrackingNo(TRACKING_PATTERN.test(raw.toUpperCase()) ? raw : "");
          setExtraNote(r.note ?? "");
        } else {
          const parsed = parseReason(r.note, nextType);
          setReason(parsed.reason);
          setExtraNote(parsed.detail);
        }
      }
      toast(
        `${related.length} satır eşleştirildi. ${related.some((r) => r.is_processed_aras) ? "Kayıt güncelleme modu." : "Yeni işlem."}`,
        "success",
      );
    } catch (e) {
      toast(
        e instanceof Error ? e.message : "Sorgu sırasında hata oluştu.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [deliveryNo, selectedFileId, toast]);

  const chooseType = (next: CargoProcessType) => {
    setType(next);
    setExtraNote("");
    setReason(next === "returned" ? "undelivered" : "address");
  };
  const isValidTracking =
    TRACKING_PATTERN.test(trackingNo.trim().toUpperCase()) &&
    !TEXT_ISSUE.test(trackingNo);
  const canSave = Boolean(
    group &&
    !saving &&
    !loading &&
    (type !== "success" || isValidTracking) &&
    (type === "success" || reason !== "other" || extraNote.trim().length >= 3),
  );

  const save = async () => {
    if (!group || !canSave) return;
    setSaving(true);
    try {
      const result = await saveCargoPanelRecord({
        deliveryNumber: group.primary.delivery_number,
        fileId: group.fileId,
        status: type,
        trackingNumber: type === "success" ? trackingNo.trim() : undefined,
        reason: type === "success" ? undefined : reason,
        extraNote: extraNote.trim(),
      });
      if (!result.success) throw new Error(result.error);
      toast(
        result.updated
          ? "Gönderi kaydı güncellendi."
          : "Yeni kargo kaydı oluşturuldu.",
        "success",
      );
      await loadStats(selectedFileId);
      clearForm();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Kayıt başarısız.", "error");
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = async (mode: "short" | "original") => {
    setExporting(mode);
    try {
      const count = await runExport(mode, selectedFileId);
      toast(`${count} kayıt dışa aktarıldı.`, "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Çıktı oluşturulamadı.", "error");
    } finally {
      setExporting(null);
    }
  };

  const deleteProfile = async () => {
    if (!confirm || (!confirm.id && wipeConfirmation !== "SIFIRLA")) return;
    setProfileBusy(true);
    try {
      const result = await deleteArasFile(confirm.id); // "" = tum profiller ve tum kayitlar.
      if (hasFailure(result))
        throw new Error(errorFrom(result, "Silme başarısız."));
      const wasCurrent = !confirm.id || confirm.id === selectedFileId;
      if (wasCurrent) {
        setSelectedFileId("");
        clearForm();
      }
      await loadFiles();
      await loadStats(wasCurrent ? "" : selectedFileId);
      toast(
        confirm.id ? "Profil silindi." : "Tüm profiller / veriler sıfırlandı.",
        "success",
      );
      setConfirm(null);
      setWipeConfirmation("");
    } catch (e) {
      toast(
        e instanceof Error ? e.message : "Silme işlemi başarısız.",
        "error",
      );
    } finally {
      setProfileBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-4 overflow-x-hidden bg-slate-50 px-3 py-3 text-slate-900 sm:px-5 sm:py-5 lg:px-7">

      {/* Operasyon özeti ve işlem akışı. Excel araçları sayfanın altında ayrı paneldedir. */}
      <PanelHeader
        selectedFileName={selectedFileName}
        employeeId={employeeId}
        files={files}
        loadFiles={loadFiles}
        loadStats={loadStats}
        selectedFileId={selectedFileId}
        stats={stats}
        remaining={remaining}
        percentage={percentage}
      />

      {/* Masaüstünde sorgu/alıcı solda, işlem formu sağda. */}
      <section className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(370px,.85fr)]">
        <div className="min-w-0 space-y-4">
        <ShipmentLookupCard
          files={files}
          selectedFileId={selectedFileId}
          setSelectedFileId={setSelectedFileId}
          clearForm={clearForm}
          inputRef={inputRef}
          deliveryNo={deliveryNo}
          setDeliveryNo={setDeliveryNo}
          loading={loading}
          lookup={lookup}
        />

        <RecipientInfoCard
          group={group}
          names={names}
          address={address}
          copy={copy}
        />

        </div>
        <div className="min-w-0 xl:sticky xl:top-4">
        <ProcessFormCard
          group={group}
          saving={saving}
          type={type}
          chooseType={chooseType}
          trackingNo={trackingNo}
          setTrackingNo={setTrackingNo}
          isValidTracking={isValidTracking}
          save={save}
          reason={reason}
          setReason={setReason}
          extraNote={extraNote}
          setExtraNote={setExtraNote}
          canSave={canSave}
        />
        </div>
      </section>


      {/* Ayrı Excel merkezi: profil, yükleme ve iki tür çıktı aynı panelin içindedir. */}
      <ExcelToolsSection
        selectedFileName={selectedFileName}
        files={files}
        setShowUploader={setShowUploader}
        setShowProfiles={setShowProfiles}
        profileBusy={profileBusy}
        exporting={exporting}
        exportCsv={exportCsv}
      />

      {/* BILDIRIM */}
      {notice && <NoticeToast notice={notice} setNotice={setNotice} />}

      {/* PROFIL YONETIM MODALI */}
      {showProfiles && (
        <ProfilesModal
          files={files}
          selectedFileId={selectedFileId}
          setShowProfiles={setShowProfiles}
          setConfirm={setConfirm}
          setWipeConfirmation={setWipeConfirmation}
        />
      )}

      {/* SILME ONAYI */}
      {confirm && (
        <DeleteConfirmDialog
          confirm={confirm}
          wipeConfirmation={wipeConfirmation}
          setWipeConfirmation={setWipeConfirmation}
          profileBusy={profileBusy}
          setConfirm={setConfirm}
          deleteProfile={deleteProfile}
        />
      )}

      {/* ESKI EXCEL YUKLEME FONKSIYONU KORUNDU */}
      <ExcelUploadDrawer
        isOpen={showUploader}
        employeeId={employeeId}
        onClose={() => {
          setShowUploader(false);
          void loadFiles();
          void loadStats(selectedFileId);
        }}
      />
    </main>
  );
}
