"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Lock, Pencil, Plus, Store, X } from "lucide-react";
import { createMarketplaceStore, updateMarketplaceStore } from "@/app/actions/marketplaces";
import { MARKETPLACES, type Marketplace, type StoreSummary, type StoreView } from "@/lib/marketplaces/types";
import { BRAND, BrandPanel, Studs } from "./BrandPanel";

const MAX_LOGO_BYTES = 200 * 1024;
const KEYS = Object.keys(MARKETPLACES) as Marketplace[];
const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f172a]";
const inputClass = "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f172a]/40";
const labelClass = "flex min-w-0 flex-col gap-1 text-xs font-bold text-slate-700";
const primaryClass = `flex h-11 items-center justify-center gap-2 rounded-md bg-[#dc3545] px-6 text-sm font-bold text-white hover:bg-[#bb2d3b] disabled:opacity-60 ${focusClass}`;
const quietClass = `flex h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100 ${focusClass}`;
const formatTime = (iso: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(iso));

const readFile = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error("Logo okunamadı."));
  reader.readAsDataURL(file);
});

async function readLogo(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > MAX_LOGO_BYTES) throw new Error("Logo en fazla 200 KB olabilir.");
  return readFile(value);
}

const readCredentials = (marketplace: Marketplace, values: FormData) => Object.fromEntries(
  Object.keys(MARKETPLACES[marketplace].fields).map(field => [field, String(values.get(field) ?? "").trim()]),
);

export function StoreLogo({ store, size = "h-11 w-11" }: { store: Pick<StoreView, "logo" | "name">; size?: string }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white`}>
      {store.logo
        // eslint-disable-next-line @next/next/no-img-element -- veritabanından gelen küçük data: görseli
        ? <img src={store.logo} alt="" className="h-full w-full object-contain p-0.5" />
        : <Store size={18} className="text-slate-400" aria-hidden />}
    </span>
  );
}

function CredentialInputs({ marketplace }: { marketplace: Marketplace }) {
  return Object.entries(MARKETPLACES[marketplace].fields).map(([field, label]) => (
    <label key={`${marketplace}-${field}`} className={labelClass}>
      {label}
      <input name={field} required maxLength={300} type={field === "sellerId" ? "text" : "password"} inputMode={field === "sellerId" ? "numeric" : undefined} autoComplete="new-password" spellCheck={false} className={inputClass} />
    </label>
  ));
}

function LogoInput({ label }: { label: string }) {
  return (
    <label className={labelClass}>
      {label}
      <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="w-full text-sm font-medium text-slate-700 file:mr-3 file:h-11 file:rounded-md file:border-0 file:bg-slate-100 file:px-4 file:text-xs file:font-bold" />
    </label>
  );
}

export default function StoreManager({ stores, canEdit }: { stores: StoreSummary[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<StoreSummary | null>(null);
  const active = stores.filter(store => store.isActive).length;
  const failing = stores.filter(store => store.isActive && store.lastError).length;

  return (
    <section className="flex w-full flex-col gap-6 pb-6">
      <BrandPanel title="Mağaza Yönetimi" art="stationery"
        summary={stores.length === 0 ? "Henüz bağlı mağaza yok." : (
          <>{active} mağaza açık{stores.length > active && `, ${stores.length - active} mağaza kapalı`}. {failing > 0
            ? <b className="text-red-700">{failing} mağaza yenilenemiyor.</b> : active > 0 && "Hepsi sorunsuz yenileniyor."}</>
        )}
        action={canEdit && <a href="#magaza-ekle" className={`${quietClass} h-10`}><Plus size={16} aria-hidden /> Mağaza ekle</a>} />

      {stores.length > 0 && (
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {stores.map(store => <StoreCard key={store.id} store={store} onEdit={canEdit ? () => setEditing(store) : undefined} />)}
        </ul>
      )}

      {canEdit && <AddStore />}
      {editing && <EditStore key={editing.id} store={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function StoreCard({ store, onEdit }: { store: StoreSummary; onEdit?: () => void }) {
  const brand = store.isActive ? BRAND[store.marketplace] : { bg: "bg-slate-300", text: "text-slate-800" };
  return (
    <li className="flex flex-col">
      <Studs count={4} className={brand.bg} />
      <div className={`flex items-center justify-between gap-3 rounded-t-md px-5 py-2.5 text-sm font-bold ${brand.bg} ${brand.text}`}>
        {MARKETPLACES[store.marketplace].label}
        <span>{store.isActive ? "Açık" : "Kapalı"}</span>
      </div>
      <div className="flex flex-1 flex-col gap-5 rounded-b-md border border-t-0 border-slate-200 bg-white p-5">
        <div className="flex items-center gap-4">
          <StoreLogo store={store} size="h-16 w-16" />
          <div className="min-w-0">
            <h2 className="break-words text-lg font-bold leading-6 text-slate-900">{store.name}</h2>
            <p className="text-sm font-medium text-slate-600">{store.lastSyncedAt ? `Son yenileme ${formatTime(store.lastSyncedAt)}` : "Henüz yenilenmedi"}</p>
          </div>
        </div>
        {store.lastError && <p className="rounded-md bg-red-50 p-3 text-sm font-semibold text-red-800">{store.lastError}</p>}
        <dl className="grid grid-cols-3 gap-3 border-t border-slate-200 pt-4">
          {([["Kargolanacak", store.waiting], ["Kargolanan", store.shipped], ["İptal", store.cancelled]] as const).map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs font-semibold text-slate-600">{label}</dt>
              <dd className="text-2xl font-bold tabular-nums text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
        {onEdit && (
          <button type="button" onClick={onEdit} aria-label={`${store.name} mağazasını düzenle`} className={`${quietClass} mt-auto w-full`}>
            <Pencil size={15} aria-hidden /> Düzenle
          </button>
        )}
      </div>
    </li>
  );
}

function AddStore() {
  const router = useRouter();
  const [marketplace, setMarketplace] = useState<Marketplace>("boyner");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setSaving(true);
    try {
      const result = await createMarketplaceStore({
        marketplace, name: String(values.get("name") ?? ""), logo: await readLogo(values.get("logo")),
        credentials: readCredentials(marketplace, values),
      });
      if (!result.ok) throw new Error(result.error);
      form.reset();
      toast.success("Bağlantı doğrulandı, mağaza kaydedildi.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Mağaza kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id="magaza-ekle" onSubmit={submit} autoComplete="off" className="scroll-mt-40 rounded-md border border-slate-200 bg-white p-5 md:p-7">
      <h2 className="text-lg font-bold text-slate-900">Mağaza ekle</h2>
      <fieldset className="mt-4">
        <legend className="mb-1 text-xs font-bold text-slate-700">Pazaryeri</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {KEYS.map(key => (
            <label key={key} className="flex cursor-pointer flex-col">
              <input type="radio" name="marketplace" value={key} checked={marketplace === key} onChange={() => setMarketplace(key)} className="peer sr-only" />
              <Studs count={4} className={marketplace === key ? BRAND[key].bg : "bg-slate-200"} />
              <span className={`rounded-md px-4 py-3 text-sm font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#0f172a] ${marketplace === key ? `${BRAND[key].bg} ${BRAND[key].text}` : "bg-slate-200 text-slate-800 hover:bg-slate-300"}`}>{MARKETPLACES[key].label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className={labelClass}>Firma adı<input name="name" required minLength={2} maxLength={80} className={inputClass} /></label>
        <LogoInput label="Firma logosu (isteğe bağlı, en fazla 200 KB)" />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-3"><CredentialInputs marketplace={marketplace} /></div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <KeyNote />
        <button type="submit" disabled={saving} className={primaryClass}>{saving ? "Bağlantı deneniyor…" : "Dene ve kaydet"}</button>
      </div>
    </form>
  );
}

function KeyNote() {
  return (
    <p className="flex max-w-[70ch] gap-2 text-xs font-medium leading-5 text-slate-700">
      <Lock size={15} className="mt-0.5 shrink-0" aria-hidden />
      API bilgileri önce pazaryerinde denenir, sonra şifreli kasaya yazılır. Kaydettikten sonra görüntülenemez, yalnızca yenisiyle değiştirilebilir.
    </p>
  );
}

function EditStore({ store, onClose }: { store: StoreSummary; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isActive, setIsActive] = useState(store.isActive);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [renewKeys, setRenewKeys] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const result = await updateMarketplaceStore({
        id: store.id, name: String(values.get("name") ?? ""), isActive,
        logo: await readLogo(values.get("logo")) ?? (removeLogo ? null : store.logo),
        credentials: renewKeys ? readCredentials(store.marketplace, values) : null,
      });
      if (!result.ok) throw new Error(result.error);
      toast.success("Değişiklikler kaydedildi.");
      router.refresh();
      onClose();
    } catch (failure) {
      // Bildirim, açık pencerenin arkasında kalacağı için hata pencerenin içinde gösterilir.
      setError(failure instanceof Error ? failure.message : "Mağaza kaydedilemedi.");
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="magaza-duzenle" onCancel={event => { if (saving) event.preventDefault(); }} onClose={onClose}
      className="m-auto max-h-[90dvh] w-[min(560px,calc(100vw-32px))] overflow-y-auto rounded-xl bg-white p-0 text-slate-900 backdrop:bg-slate-950/60">
      <div className={`flex items-center justify-between gap-3 px-6 py-3 ${BRAND[store.marketplace].bg} ${BRAND[store.marketplace].text}`}>
        <h2 id="magaza-duzenle" className="text-base font-bold">{MARKETPLACES[store.marketplace].label} mağazasını düzenle</h2>
        <button type="button" onClick={() => dialog.current?.close()} disabled={saving} aria-label="Kapat" className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-current"><X size={18} aria-hidden /></button>
      </div>
      <form onSubmit={submit} autoComplete="off" className="flex flex-col gap-5 p-6">
        <label className={labelClass}>Firma adı<input name="name" required minLength={2} maxLength={80} defaultValue={store.name} className={inputClass} /></label>

        <div className="flex items-end gap-4">
          <StoreLogo store={removeLogo ? { ...store, logo: null } : store} size="h-16 w-16" />
          <div className="min-w-0 flex-1"><LogoInput label="Yeni logo (en fazla 200 KB)" /></div>
        </div>
        {store.logo && (
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <input type="checkbox" checked={removeLogo} onChange={event => setRemoveLogo(event.target.checked)} className="h-4 w-4 accent-[#0f172a]" /> Kayıtlı logoyu kaldır
          </label>
        )}

        <label className="flex items-start gap-3 border-t border-slate-200 pt-5 text-sm font-semibold text-slate-800">
          <input type="checkbox" checked={isActive} onChange={event => setIsActive(event.target.checked)} className="mt-0.5 h-5 w-5 accent-[#0f172a]" />
          <span>Mağaza açık<span className="block text-xs font-medium text-slate-600">Kapalı mağazanın siparişleri yenilenmez ve etiketi yazdırılamaz.</span></span>
        </label>

        <div className="flex flex-col gap-4 border-t border-slate-200 pt-5">
          <label className="flex items-start gap-3 text-sm font-semibold text-slate-800">
            <input type="checkbox" checked={renewKeys} onChange={event => setRenewKeys(event.target.checked)} className="mt-0.5 h-5 w-5 accent-[#0f172a]" />
            <span>API bilgilerini yenile<span className="block text-xs font-medium text-slate-600">İşaretlemezseniz kayıtlı bilgiler aynen kalır. Yalnızca aynı mağazanın yeni bilgilerini girin.</span></span>
          </label>
          {renewKeys && <><CredentialInputs marketplace={store.marketplace} /><KeyNote /></>}
        </div>

        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => dialog.current?.close()} disabled={saving} className={quietClass}>Vazgeç</button>
          <button type="submit" disabled={saving} className={primaryClass}>{saving ? (renewKeys ? "Bağlantı deneniyor…" : "Kaydediliyor…") : "Değişiklikleri kaydet"}</button>
        </div>
      </form>
    </dialog>
  );
}
