import { Clock, FileText, Package, UserCheck } from "lucide-react";
import type { TransferFullDetail } from "./types";

interface TransferActorCardsProps {
  transferDetail: TransferFullDetail;
}

export function TransferActorCards({ transferDetail }: TransferActorCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
      {/* KUTU 1: OLUŞTURAN */}
      <div className="bg-white border border-slate-300 border-l-4 border-l-blue-600 rounded-sm p-3.5 shadow-xs flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest font-mono">
            1. TRANSFERİ OLUŞTURAN
          </span>
          <FileText size={15} className="text-blue-600" />
        </div>
        <div>
          <p className="text-sm font-black text-slate-900 uppercase truncate">
            {transferDetail.actors.creator.name}
          </p>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
            {transferDetail.actors.creator.title}
          </p>
        </div>
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>Oluşturma:</span>
          <span className="font-bold text-slate-700">
            {transferDetail.actors.creator.time
              ? new Date(transferDetail.actors.creator.time).toLocaleString("tr-TR")
              : "-"}
          </span>
        </div>
      </div>

      {/* KUTU 2: TOPLAYAN (PICKER) - Atanmadıysa soluk/boş görünür */}
      <div
        className={`rounded-sm p-3.5 flex flex-col justify-between gap-2 transition-all ${
          transferDetail.actors.picker.isAssigned
            ? "bg-white border border-slate-300 border-l-4 border-l-purple-600 shadow-xs"
            : "bg-slate-100/70 border border-dashed border-slate-300 border-l-4 border-l-slate-400 opacity-80"
        }`}
      >
        <div className="flex items-center justify-between">
          <span
            className={`text-[10px] font-black uppercase tracking-widest font-mono ${
              transferDetail.actors.picker.isAssigned
                ? "text-purple-600"
                : "text-slate-500"
            }`}
          >
            2. DEPO TOPLAMA / HAZIRLAYAN
          </span>
          <Package
            size={15}
            className={
              transferDetail.actors.picker.isAssigned
                ? "text-purple-600"
                : "text-slate-400"
            }
          />
        </div>
        <div>
          {transferDetail.actors.picker.isAssigned ? (
            <>
              <p className="text-sm font-black text-slate-900 uppercase truncate">
                {transferDetail.actors.picker.name}
              </p>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                {transferDetail.actors.picker.title}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-black text-slate-400 uppercase italic">
                — Henüz Atanmadı —
              </p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                Toplama işlemi bekleniyor
              </p>
            </>
          )}
        </div>
        <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>Lojistik / Araç:</span>
          <span className="font-bold text-slate-700 truncate max-w-[150px]">
            {transferDetail.carrier_name}
          </span>
        </div>
      </div>

      {/* KUTU 3: SAYIMI & TESLİMATI TAMAMLAYAN - Sadece TAMAMLANDI ise dolu görünür, değilse boş kalır */}
      <div
        className={`rounded-sm p-3.5 flex flex-col justify-between gap-2 transition-all ${
          transferDetail.actors.completer.isCompleted
            ? "bg-white border border-slate-300 border-l-4 border-l-emerald-600 shadow-xs"
            : "bg-slate-100/70 border border-dashed border-slate-300 border-l-4 border-l-slate-300 opacity-75"
        }`}
      >
        <div className="flex items-center justify-between">
          <span
            className={`text-[10px] font-black uppercase tracking-widest font-mono ${
              transferDetail.actors.completer.isCompleted
                ? "text-emerald-600"
                : "text-slate-400"
            }`}
          >
            3. TESLİM SAYIMINI TAMAMLAYAN
          </span>
          {transferDetail.actors.completer.isCompleted ? (
            <UserCheck size={15} className="text-emerald-600" />
          ) : (
            <Clock size={15} className="text-slate-400" />
          )}
        </div>

        {transferDetail.actors.completer.isCompleted ? (
          <>
            <div>
              <p className="text-sm font-black text-slate-900 uppercase truncate">
                {transferDetail.actors.completer.name}
              </p>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                {transferDetail.actors.completer.title}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>Tamamlanma:</span>
              <span className="font-bold text-emerald-700">
                {transferDetail.actors.completer.time
                  ? new Date(transferDetail.actors.completer.time).toLocaleString(
                      "tr-TR"
                    )
                  : "Tamamlandı"}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="py-1">
              <p className="text-xs font-black text-slate-400 uppercase tracking-wider italic">
                — Henüz Teslim Sayımı Yapılmadı —
              </p>
              <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">
                Varış şubesinde barkod okutulması bekleniyor
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>Tamamlanma:</span>
              <span>-</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
