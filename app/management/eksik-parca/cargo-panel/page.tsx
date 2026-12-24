"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { getArasFiles, deleteArasFile } from "@/app/actions/aras-integration";
import { saveCargoPanelRecord, type CargoProcessType } from "@/app/actions/aras-panel-v2";
import { useAuth } from "@/components/providers/AuthProvider";
import type { PostalPlace } from "@/lib/postal-match";
import DeleteConfirmDialog from "./_components/DeleteConfirmDialog";
import ExcelToolsSection from "./_components/ExcelToolsSection";
import NoticeToast from "./_components/NoticeToast";
import PanelHeader from "./_components/PanelHeader";
import PostalCard from "./_components/PostalCard";
import PostalFinder from "./_components/PostalFinder";
import ProcessFormCard from "./_components/ProcessFormCard";
import ProfilesModal from "./_components/ProfilesModal";
import RecentList from "./_components/RecentList";
import RecipientInfoCard from "./_components/RecipientInfoCard";
import ShipmentLookupCard from "./_components/ShipmentLookupCard";
import { runExport } from "./_components/export-data";
import {
  MISSING_OPTIONS,
  RETURN_OPTIONS,
  TEXT_ISSUE,
  TRACKING_PATTERN,
  copyText,
  errorFrom,
  getJson,
  hasFailure,
  normalizeResult,
  parseReason,
} from "./_components/helpers";
import type {
  DeleteTarget,
  Group,
  LookupResponse,
  Notice,
  Profile,
  RecentItem,
  Stats,
} from "./_components/types";

// Excel ve kamera kitaplıkları büyük; yalnızca kullanıldıklarında indirilir.
const ExcelUploadDrawer = dynamic(() => import("./ExcelUploadDrawer"), { ssr: false });
const CameraScanner = dynamic(() => import("./_components/CameraScanner"), { ssr: false });

/** Kayıtlı durumu forma çevirir. Hiçbir değer burada değiştirilip geri yazılmaz. */
function formFromRecord({ records, existing }: LookupResponse) {
  const form = { type: "success" as CargoProcessType, trackingNo: "", reason: "address", extraNote: "" };
  if (existing) {
    form.type = existing.missing_address ? "missing" : existing.is_returned ? "returned" : "success";
    if (form.type === "success") {
      const raw = (existing.aras_tracking_number ?? "").trim();
      return { ...form, trackingNo: TRACKING_PATTERN.test(raw.toUpperCase()) ? raw : "", extraNote: existing.note ?? "" };
    }
    const parsed = parseReason(existing.note, form.type);
    return { ...form, reason: parsed.reason, extraNote: parsed.detail };
  }
  // Eski veride hata açıklaması takip alanına yazılmıştı: okumada tanı, yeni kayıtta tekrarlama.
  const legacy = records[0].aras_tracking_number?.trim() ?? "";
  if (TEXT_ISSUE.test(legacy)) return { ...form, type: "missing" as const, reason: "other", extraNote: legacy };
  return { ...form, trackingNo: TRACKING_PATTERN.test(legacy.toUpperCase()) ? legacy : "" };
}

export default function CargoPanelPage() {
  const { userProfile } = useAuth();
  const personnelName = userProfile?.fullName ?? "";

  const [files, setFiles] = useState<Profile[]>([]);
  const [selectedFileId, setSelectedFileId] = useState(""); // "" = tüm veritabanında ara
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveryNo, setDeliveryNo] = useState("");
  const [group, setGroup] = useState<Group | null>(null);
  const [picked, setPicked] = useState<PostalPlace | null>(null);
  const [type, setType] = useState<CargoProcessType>("success");
  const [reason, setReason] = useState("address");
  const [trackingNo, setTrackingNo] = useState("");
  const [extraNote, setExtraNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [exporting, setExporting] = useState<"short" | "original" | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [wipeConfirmation, setWipeConfirmation] = useState("");
  const [showUploader, setShowUploader] = useState(false);
  const [uploaderLoaded, setUploaderLoaded] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showProfiles, setShowProfiles] = useState(false);
  const [confirm, setConfirm] = useState<DeleteTarget | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const trackingRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lookupRequest = useRef<AbortController | null>(null);
  const statsRequest = useRef<AbortController | null>(null);
  const savingRef = useRef(false);

  const toast = useCallback((message: string, kind: "success" | "error" | "info" = "info") => {
    setNotice({ message, type: kind });
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), kind === "error" ? 8000 : 3500);
  }, []);

  const copy = useCallback(async (value: string, label: string) => {
    if (!value.trim()) {
      toast("Kopyalanacak bilgi bulunamadı.", "error");
      return false;
    }
    const copied = await copyText(value);
    if (copied) toast(`${label} kopyalandı.`, "success");
    else toast("Kopyalanamadı. Tarayıcıda pano iznini açın.", "error");
    return copied;
  }, [toast]);

  const pasteTracking = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) return toast("Pano boş. Önce kargo panelinde barkodu kopyalayın.", "error");
      setTrackingNo(text.slice(0, 64));
    } catch {
      toast("Pano okunamadı. Barkod alanına Ctrl+V ile yapıştırın.", "error");
    }
    trackingRef.current?.focus();
  };

  const loadFiles = useCallback(async () => {
    try {
      const result = await getArasFiles();
      if (hasFailure(result)) throw new Error(errorFrom(result, "Dosyalar alınamadı."));
      setFiles(normalizeResult<Profile>(result));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Profiller yüklenemedi.", "error");
    }
  }, [toast]);

  const loadStats = useCallback(async (fileId: string) => {
    statsRequest.current?.abort();
    const controller = new AbortController();
    statsRequest.current = controller;
    try {
      const result = await getJson<Stats & { success: boolean }>(
        `/api/management/cargo-panel/stats${fileId ? `?fileId=${fileId}` : ""}`, controller.signal);
      if (result.success && !controller.signal.aborted) setStats(result);
    } catch {
      /* İstatistik arızası operasyonu engellemesin; eldeki sayılar ekranda kalır. */
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ilk veri yüklemesi
    void loadFiles();
    // Dokunmatik telefonda klavye kendiliğinden açılmasın.
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      lookupRequest.current?.abort();
      statsRequest.current?.abort();
    };
  }, [loadFiles]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- profil değişince sayılar yenilenir
    void loadStats(selectedFileId);
  }, [loadStats, selectedFileId]);

  const refreshAll = async () => {
    setRefreshing(true);
    await Promise.all([loadFiles(), loadStats(selectedFileId)]);
    setRefreshing(false);
  };

  const applyForm = (form: { type: CargoProcessType; trackingNo: string; reason: string; extraNote: string }) => {
    setType(form.type);
    setTrackingNo(form.trackingNo);
    setReason(form.reason);
    setExtraNote(form.extraNote);
  };

  const clearForm = useCallback(() => {
    lookupRequest.current?.abort();
    lookupRequest.current = null;
    setLoading(false);
    setGroup(null);
    setPicked(null);
    setDeliveryNo("");
    applyForm({ type: "success", trackingNo: "", reason: "address", extraNote: "" });
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const lookup = async (value = deliveryNo, fileId = selectedFileId) => {
    const target = value.trim().replace(/\s/g, "");
    // Gönderi açıkken okutulan harfli barkod (CPR...) takip numarasıdır; kaydetmek ayrı onay ister.
    if (group && /[A-Za-z]/.test(target) && TRACKING_PATTERN.test(target.toUpperCase())) {
      setDeliveryNo(group.primary.delivery_number);
      if (type !== "success") return toast("Barkod için önce Gönderildi seçeneğine geçin.", "error");
      setTrackingNo(target.toUpperCase());
      trackingRef.current?.focus();
      return toast("Barkod alındı. Kontrol edip kaydedin.", "info");
    }
    if (!/^\d{7,20}$/.test(target)) {
      inputRef.current?.select();
      return toast("Geçerli bir Delivery Number okutun (7-20 hane).", "error");
    }

    lookupRequest.current?.abort();
    const controller = new AbortController();
    lookupRequest.current = controller;
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 20000);
    setDeliveryNo(target);
    setLoading(true);
    setGroup(null);
    setPicked(null);
    applyForm({ type: "success", trackingNo: "", reason: "address", extraNote: "" });
    try {
      const params = new URLSearchParams({ delivery: target });
      if (fileId) params.set("fileId", fileId);
      const result = await getJson<LookupResponse>(`/api/management/cargo-panel/lookup?${params}`, controller.signal);
      if (lookupRequest.current !== controller) return;

      const { records } = result;
      const processed = records.some((record) => record.is_processed_aras === true);
      setGroup({
        records,
        primary: records[0],
        fileId: result.fileId,
        count: records.length,
        uniqueSd: [...new Set(records.map((record) => record.sd_document?.trim()).filter((sd): sd is string => Boolean(sd)))],
        processed,
        profileIds: result.profileIds,
        cancelled: Boolean(result.existing?.is_cancelled),
        canSave: result.canSave,
        postal: result.postal,
      });
      applyForm(formFromRecord(result));
      setSelectedFileId(result.fileId); // Otomatik profil seçimi korunur.
      const profileName = files.find((file) => file.id === result.fileId)?.filename;
      toast(
        result.switched
          ? `Seçili profilde yoktu, ${profileName ? `"${profileName}"` : "bulunduğu"} profiline geçildi.`
          : `${records.length} satır bulundu. ${processed ? "Daha önce işlenmiş, güncelleme yapabilirsiniz." : "Yeni işlem."}`,
        result.switched ? "info" : "success",
      );
      requestAnimationFrame(() => {
        // Sonraki okutma eskisinin üzerine yazsın; sonuç ve kaydet düğmesi görünür alana gelsin.
        inputRef.current?.select();
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        resultRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      });
    } catch (error) {
      if (lookupRequest.current !== controller) return;
      toast(timedOut ? "Sorgu 20 saniyede yanıt vermedi. Tekrar deneyin."
        : error instanceof Error ? error.message : "Sorgu sırasında hata oluştu.", "error");
      requestAnimationFrame(() => inputRef.current?.select());
    } finally {
      clearTimeout(timeout);
      if (lookupRequest.current === controller) setLoading(false);
    }
  };

  const chooseType = (next: CargoProcessType) => {
    if (next === type) return;
    setType(next);
    setExtraNote("");
    setReason(next === "returned" ? "undelivered" : "address");
  };

  const tracking = trackingNo.trim().toUpperCase().replace(/\s/g, "");
  const trackingError = !tracking ? ""
    : tracking === group?.primary.delivery_number ? "Bu, gönderinin Delivery Number'ı. Kargo panelinde üretilen barkodu girin."
    : !TRACKING_PATTERN.test(tracking) || TEXT_ISSUE.test(tracking) ? "Geçerli bir barkod değil: 10-32 harf ve rakam olmalı."
    : "";
  const canSave = Boolean(
    group?.canSave && !saving && !loading &&
    (type === "success" ? tracking && !trackingError : reason !== "other" || extraNote.trim().length >= 3),
  );

  const save = async () => {
    if (!group || !canSave || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const result = await saveCargoPanelRecord({
        deliveryNumber: group.primary.delivery_number,
        fileId: group.fileId,
        status: type,
        trackingNumber: type === "success" ? tracking : undefined,
        reason: type === "success" ? undefined : reason,
        extraNote: extraNote.trim(),
      });
      if (!result.success) throw new Error(result.error);
      toast(result.updated ? "Gönderi kaydı güncellendi." : "Yeni kargo kaydı oluşturuldu.", "success");

      const option = (type === "missing" ? MISSING_OPTIONS : RETURN_OPTIONS).find((item) => item.value === reason);
      const saved: RecentItem = {
        delivery: group.primary.delivery_number,
        fileId: group.fileId,
        name: group.primary.customer_name ?? "",
        type,
        detail: type === "success" ? tracking : option?.label ?? "",
        time: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
      };
      setRecent((items) => [saved, ...items.filter((item) => item.delivery !== saved.delivery)].slice(0, 8));
      // Sayılar hemen artar, kesin değer arka planda gelir: personel sonraki okutma için beklemez.
      if (!group.processed) {
        setStats((current) => current && { ...current, processed: current.processed + 1, today: current.today + 1 });
      }
      clearForm();
      void loadStats(selectedFileId);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Kayıt başarısız.", "error");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const dialogOpen = showProfiles || showUploader || showCamera || Boolean(confirm);
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; });
  useEffect(() => {
    if (dialogOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "F2") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialogOpen]);

  const exportCsv = async (mode: "short" | "original") => {
    setExporting(mode);
    try {
      const count = await runExport(mode, selectedFileId);
      toast(`${count} kayıt dışa aktarıldı.`, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Çıktı oluşturulamadı.", "error");
    } finally {
      setExporting(null);
    }
  };

  const deleteProfile = async () => {
    if (!confirm || (!confirm.id && wipeConfirmation !== "SIFIRLA")) return;
    setProfileBusy(true);
    try {
      const result = await deleteArasFile(confirm.id); // "" = tüm profiller ve tüm kayıtlar.
      if (hasFailure(result)) throw new Error(errorFrom(result, "Silme başarısız."));
      const wasCurrent = !confirm.id || confirm.id === selectedFileId;
      if (wasCurrent) {
        setSelectedFileId("");
        clearForm();
      }
      await Promise.all([loadFiles(), loadStats(wasCurrent ? "" : selectedFileId)]);
      toast(confirm.id ? "Profil silindi." : "Tüm profiller / veriler sıfırlandı.", "success");
      setConfirm(null);
      setWipeConfirmation("");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Silme işlemi başarısız.", "error");
    } finally {
      setProfileBusy(false);
    }
  };

  const selectedFileName = files.find((file) => file.id === selectedFileId)?.filename ?? "TÜM VERİTABANINDA ÇALIŞ";
  const readyToSave = type === "success" ? Boolean(tracking) : true;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-4 text-slate-900">
      <PanelHeader
        selectedFileName={selectedFileName}
        personnelName={personnelName}
        profileCount={files.length}
        refreshing={refreshing}
        onRefresh={() => void refreshAll()}
        stats={stats}
      />

      <ShipmentLookupCard
        files={files}
        selectedFileId={selectedFileId}
        onSelectFile={(id) => {
          setSelectedFileId(id);
          clearForm();
        }}
        onClear={clearForm}
        onOpenCamera={() => setShowCamera(true)}
        inputRef={inputRef}
        deliveryNo={deliveryNo}
        setDeliveryNo={setDeliveryNo}
        loading={loading}
        lookup={() => void lookup()}
        step={!group ? 1 : readyToSave ? 3 : 2}
      />

      <div ref={resultRef} className="grid min-w-0 scroll-mt-[110px] grid-cols-1 items-start gap-4 md:scroll-mt-[260px] lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,.85fr)] lg:grid-rows-[auto_1fr]">
        {/* DOM sırası mobil akıştır: bilgiler, form, posta kodu arama. Geniş ekranda form sağ sütuna geçer. */}
        {(loading || group) && (
        <div className="min-w-0 space-y-4 lg:col-start-1">
          {loading && <LookupSkeleton />}
          {group && (
            <>
              <PostalCard key={`postal-${group.primary.id}`} group={group} picked={picked} onPick={setPicked} copy={copy} />
              <RecipientInfoCard
                key={`recipient-${group.primary.id}`}
                group={group}
                files={files}
                onOpenInProfile={(id) => void lookup(group.primary.delivery_number, id)}
                copy={copy}
              />
            </>
          )}
        </div>
        )}
        <div className={`min-w-0 self-stretch lg:col-start-2 lg:row-span-2 lg:row-start-1 ${group || recent.length ? "" : "max-lg:hidden"}`}>
          {/* Bilgiler aşağıya doğru kopyalanırken barkod alanı yüksek ekranlarda görünür kalır. */}
          <div className="space-y-4 lg:[@media(min-height:820px)]:sticky lg:[@media(min-height:820px)]:top-[260px]">
          <div className={group ? "" : "max-lg:hidden"}>
            <ProcessFormCard
              group={group}
              loading={loading}
              saving={saving}
              type={type}
              chooseType={chooseType}
              trackingRef={trackingRef}
              trackingNo={trackingNo}
              setTrackingNo={setTrackingNo}
              trackingError={trackingError}
              onPaste={() => void pasteTracking()}
              save={() => void save()}
              reason={reason}
              setReason={setReason}
              extraNote={extraNote}
              setExtraNote={setExtraNote}
              canSave={canSave}
            />
          </div>
          <RecentList items={recent} onOpen={(item) => void lookup(item.delivery, item.fileId)} />
          </div>
        </div>
        <div className="min-w-0 lg:col-start-1">
          <PostalFinder
            key={group ? group.primary.id : "free"}
            initialProvince={group && !group.postal.best ? group.postal.province ?? "" : ""}
            initialDistrict={group && !group.postal.best ? group.postal.district ?? "" : ""}
            onPick={group ? setPicked : undefined}
            copy={copy}
          />
        </div>
      </div>

      {/* Ayrı Excel merkezi: profil, yükleme ve iki tür çıktı aynı panelin içindedir. */}
      <ExcelToolsSection
        selectedFileName={selectedFileName}
        files={files}
        setShowUploader={(value) => {
          setUploaderLoaded(true);
          setShowUploader(value);
        }}
        setShowProfiles={setShowProfiles}
        profileBusy={profileBusy}
        exporting={exporting}
        exportCsv={exportCsv}
      />

      {notice && <NoticeToast notice={notice} setNotice={setNotice} />}

      {showCamera && (
        <CameraScanner
          onClose={() => setShowCamera(false)}
          onScan={(value) => {
            setShowCamera(false);
            void lookup(value);
          }}
        />
      )}

      {showProfiles && (
        <ProfilesModal
          files={files}
          selectedFileId={selectedFileId}
          setShowProfiles={setShowProfiles}
          setConfirm={setConfirm}
          setWipeConfirmation={setWipeConfirmation}
        />
      )}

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

      {uploaderLoaded && (
        <ExcelUploadDrawer
          isOpen={showUploader}
          employeeId={personnelName}
          onClose={() => {
            setShowUploader(false);
            void loadFiles();
            void loadStats(selectedFileId);
          }}
        />
      )}
    </div>
  );
}

function LookupSkeleton() {
  return (
    <div role="status" aria-label="Gönderi sorgulanıyor" className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="h-14 w-56 animate-pulse rounded bg-slate-200" />
      {[1, 2, 3, 4].map((row) => <div key={row} className="h-6 animate-pulse rounded bg-slate-100" />)}
    </div>
  );
}
