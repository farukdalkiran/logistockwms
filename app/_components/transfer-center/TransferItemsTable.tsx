import { Box } from "lucide-react";
import type { TransferFullDetail } from "./types";

interface TransferItemsTableProps {
  transferDetail: TransferFullDetail;
}

export function TransferItemsTable({ transferDetail }: TransferItemsTableProps) {
  return (
    <div className="bg-white border border-slate-300 rounded-sm overflow-hidden shadow-xs shrink-0">
      <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead className="bg-slate-100 border-b-2 border-slate-200 sticky top-0 z-10">
            <tr className="text-[10px] font-black uppercase tracking-widest text-slate-600">
              <th className="py-2.5 px-3 border-r border-slate-200 w-12 text-center">
                #
              </th>
              <th className="py-2.5 px-3 border-r border-slate-200">
                Ürün & Barkod / SKU
              </th>
              <th className="py-2.5 px-3 text-center border-r border-slate-200 w-24">
                Talep
              </th>
              <th className="py-2.5 px-3 text-center border-r border-slate-200 w-24">
                Onay
              </th>
              <th className="py-2.5 px-3 text-center border-r border-slate-200 w-24">
                Sevk
              </th>
              <th className="py-2.5 px-3 text-center border-r border-slate-200 w-24">
                Sayılan
              </th>
              <th className="py-2.5 px-3 text-right w-32">Sayım Durumu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs font-bold text-slate-700">
            {transferDetail.items.map((item, index) => {
              const isCompleted = transferDetail.actors.completer.isCompleted;
              const hasDiff =
                isCompleted && item.sent_qty !== item.received_qty;

              return (
                <tr
                  key={item.id}
                  className={
                    hasDiff ? "bg-red-50/70 hover:bg-red-50" : "hover:bg-slate-50"
                  }
                >
                  <td className="py-2.5 px-3 border-r border-slate-100 font-mono text-[11px] font-black text-slate-400 text-center">
                    {index + 1}
                  </td>

                  <td className="py-2.5 px-3 border-r border-slate-100">
                    <div className="flex items-center gap-2.5">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-9 h-9 rounded-sm object-cover border border-slate-200 shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-sm bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                          <Box size={15} className="text-slate-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate max-w-[320px]">
                          {item.name}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500 mt-0.5">
                          <span>BARKOD: {item.barcode}</span>
                          <span>•</span>
                          <span>SKU: {item.sku}</span>
                          {item.is_consumable && (
                            <span className="bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0 rounded-sm text-[9px] font-black">
                              SARF
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-2.5 px-3 text-center border-r border-slate-100 font-mono text-slate-600">
                    {item.requested_qty}
                  </td>
                  <td className="py-2.5 px-3 text-center border-r border-slate-100 font-mono text-blue-700 font-black">
                    {item.approved_qty}
                  </td>
                  <td className="py-2.5 px-3 text-center border-r border-slate-100 font-mono text-purple-700 font-black">
                    {item.sent_qty}
                  </td>
                  <td className="py-2.5 px-3 text-center border-r border-slate-100 font-mono text-emerald-700 font-black">
                    {isCompleted ? item.received_qty : "-"}
                  </td>

                  <td className="py-2.5 px-3 text-right">
                    {hasDiff ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-[#dc3545] border border-red-300 rounded-sm text-[9px] font-black uppercase">
                        FARK: {item.received_qty - item.sent_qty}
                      </span>
                    ) : isCompleted ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-sm text-[9px] font-black uppercase">
                        TAM EŞLEŞTİ
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-500 border border-slate-300 rounded-sm text-[9px] font-black uppercase">
                        BEKLENİYOR
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {transferDetail.items.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 text-center text-slate-400 text-xs font-bold uppercase tracking-widest"
                >
                  Bu transfere ait ürün kalemi bulunamadı
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
