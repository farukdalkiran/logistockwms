import { PackageSearch } from "lucide-react";
import { COLORS } from "./helpers";

// BOŞ ÜRÜN DURUMU
export default function EmptyState() {
  return (
    <div
      className="w-full flex flex-col items-center justify-center py-24 px-5 border border-dashed rounded-[4px]"
      style={{
        backgroundColor: COLORS.surface,
        borderColor: "#CBD5E1",
      }}
    >
      <div
        className="w-16 h-16 flex items-center justify-center mb-5 rounded-[4px]"
        style={{
          backgroundColor: "#FEF9C3",
          color: COLORS.dark,
        }}
      >
        <PackageSearch size={31} strokeWidth={1.7} />
      </div>

      <h3
        className="text-lg font-black uppercase tracking-wider"
        style={{ color: COLORS.text }}
      >
        Ürün Bulunamadı
      </h3>

      <p
        className="text-xs sm:text-sm font-semibold text-center mt-2"
        style={{ color: COLORS.muted }}
      >
        Arama kriterlerinize uygun ürün kaydı bulunamadı.
      </p>
    </div>
  );
}
