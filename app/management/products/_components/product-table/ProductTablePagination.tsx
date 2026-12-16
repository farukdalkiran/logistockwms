"use client";

import type { StateSetter } from "./types";

interface ProductTablePaginationProps {
  page: number;
  setPage: StateSetter<number>;
  rowsPerPage: number;
  setRowsPerPage: StateSetter<number>;
  totalCount: number;
}

export default function ProductTablePagination({
  page,
  setPage,
  rowsPerPage,
  setRowsPerPage,
  totalCount,
}: ProductTablePaginationProps) {
  return (
    <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-medium text-slate-500 shrink-0">
      <div className="flex items-center gap-2">
        <span>Sayfa başına:</span>
        <select
          value={rowsPerPage}
          onChange={(e) => {
            setRowsPerPage(Number(e.target.value));
            setPage(1);
          }}
          className="border border-slate-300 rounded px-2 py-1 outline-none focus:border-[#dc3545] bg-white"
        >
          <option value={10}>10</option>
          <option value={25}>25</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>
      </div>
      <div>
        Toplam{" "}
        <span className="font-bold text-slate-800">{totalCount}</span>{" "}
        kayıttan{" "}
        <span className="font-bold text-slate-800">
          {totalCount > 0 ? (page - 1) * rowsPerPage + 1 : 0} -{" "}
          {Math.min(page * rowsPerPage, totalCount)}
        </span>{" "}
        arası
      </div>
      <div className="flex items-center gap-1">
        <button
          disabled={page === 1}
          onClick={() => setPage((p) => p - 1)}
          className="px-3 py-1.5 border border-slate-200 bg-white rounded hover:bg-slate-100 disabled:opacity-50 transition-colors shadow-sm"
        >
          Önceki
        </button>
        <button
          disabled={page * rowsPerPage >= totalCount}
          onClick={() => setPage((p) => p + 1)}
          className="px-3 py-1.5 border border-slate-200 bg-white rounded hover:bg-slate-100 disabled:opacity-50 transition-colors shadow-sm"
        >
          Sonraki
        </button>
      </div>
    </div>
  );
}
