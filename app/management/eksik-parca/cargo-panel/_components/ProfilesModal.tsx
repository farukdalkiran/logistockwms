import { ShieldAlert, Trash2, X } from "lucide-react";
import { BTN, fmtDate } from "./helpers";
import type { DeleteTarget, Profile } from "./types";

type ProfilesModalProps = {
  files: Profile[];
  selectedFileId: string;
  setShowProfiles: (value: boolean) => void;
  setConfirm: (value: DeleteTarget | null) => void;
  setWipeConfirmation: (value: string) => void;
};

export default function ProfilesModal({
  files,
  selectedFileId,
  setShowProfiles,
  setConfirm,
  setWipeConfirmation,
}: ProfilesModalProps) {
  return (
    <div
      className="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-950/65 p-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setShowProfiles(false);
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Profil yönetimi"
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[5px] border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
          <div>
            <h3 className="font-bold">Profil Yönetimi</h3>
            <p className="mt-0.5 text-xs text-slate-300">
              Yüklü dosyalar ve silme seçenekleri
            </p>
          </div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={() => setShowProfiles(false)}
            className="rounded-[4px] p-1.5 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="divide-y divide-slate-200 border border-slate-200">
            {files.length ? (
              files.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="break-all text-sm font-semibold">
                      {f.filename}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {fmtDate(f.created_at)}{" "}
                      {f.id === selectedFileId ? "• Aktif profil" : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({ id: f.id, name: f.filename })
                    }
                    className={`${BTN} border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100`}
                  >
                    <Trash2 className="h-4 w-4" /> Sil
                  </button>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                Henüz profil yüklenmemiş.
              </div>
            )}
          </div>
          <div className="mt-5 rounded-[5px] border border-rose-200 bg-rose-50 p-3">
            <div className="flex items-start gap-2 text-sm font-semibold text-rose-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> Tehlikeli
              işlem
            </div>
            <p className="my-2 text-xs leading-5 text-rose-800">
              Tüm veritabanını sıfırlama, mevcut{" "}
              <code>deleteArasFile("")</code> işlevini çalıştırır. Geri
              alınamaz.
            </p>
            <button
              type="button"
              onClick={() => {
                setWipeConfirmation("");
                setConfirm({ id: "", name: "TÜM PROFİLLER VE VERİLER" });
              }}
              className={`${BTN} border-rose-700 bg-rose-700 text-white hover:bg-rose-800`}
            >
              <Trash2 className="h-4 w-4" /> Tüm Veritabanını Sıfırla
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
