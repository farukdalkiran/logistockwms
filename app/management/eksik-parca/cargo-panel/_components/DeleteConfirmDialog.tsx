import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { BTN, BTN_OUTLINE, INPUT, LABEL } from "./helpers";
import type { DeleteTarget } from "./types";

type DeleteConfirmDialogProps = {
  confirm: DeleteTarget;
  wipeConfirmation: string;
  setWipeConfirmation: (value: string) => void;
  profileBusy: boolean;
  setConfirm: (value: DeleteTarget | null) => void;
  deleteProfile: () => Promise<void>;
};

export default function DeleteConfirmDialog({
  confirm,
  wipeConfirmation,
  setWipeConfirmation,
  profileBusy,
  setConfirm,
  deleteProfile,
}: DeleteConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-slate-950/75 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="aras-delete-title"
        className="w-full max-w-md rounded-[5px] border border-rose-300 bg-white p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center gap-2 text-rose-700">
          <AlertTriangle className="h-5 w-5" />
          <h3 id="aras-delete-title" className="font-bold">
            Kalıcı Silme Onayı
          </h3>
        </div>
        <p className="break-words text-sm leading-6 text-slate-700">
          <strong>{confirm.name}</strong> için silme işlemi geri alınamaz.
          Devam etmek istediğinize emin misiniz?
        </p>
        {!confirm.id && (
          <div className="mt-3">
            <label className={LABEL} htmlFor="aras-confirm-wipe">
              Tümünü silmek için SIFIRLA yazın
            </label>
            <input
              id="aras-confirm-wipe"
              className={`${INPUT} mt-1`}
              value={wipeConfirmation}
              onChange={(e) => setWipeConfirmation(e.target.value)}
              placeholder="SIFIRLA"
              autoComplete="off"
            />
          </div>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={profileBusy}
            onClick={() => setConfirm(null)}
            className={BTN_OUTLINE}
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={
              profileBusy || (!confirm.id && wipeConfirmation !== "SIFIRLA")
            }
            onClick={() => void deleteProfile()}
            className={`${BTN} border-rose-700 bg-rose-700 text-white hover:bg-rose-800`}
          >
            {profileBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}{" "}
            Kalıcı Olarak Sil
          </button>
        </div>
      </div>
    </div>
  );
}
