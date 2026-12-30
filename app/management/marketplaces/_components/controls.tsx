/** Pazaryeri ekranlarının ortak filtre kutuları ve tarih biçimleri. */
export const controlClass = "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f172a]/40";
export const secondaryClass = "flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[#0f172a]/40 disabled:opacity-50";


export const timeFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("tr-TR", { ...options, timeZone: "Europe/Istanbul" });
  return (iso: string | null) => iso ? format.format(new Date(iso)) : "";
};

export function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`flex min-w-0 flex-col gap-1 text-xs font-bold text-slate-700 ${className}`}>{label}{children}</label>;
}

export function Choice({ label, value, options, onChange }: {
  label: string; value: string; options: [value: string, text: string][]; onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={event => onChange(event.target.value)} className={`${controlClass} ${value && label !== "Sıralama" ? "border-[#0f172a]" : ""}`}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </Field>
  );
}
