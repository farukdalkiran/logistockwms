"use server";

import { loadAttendanceBoard } from "@/lib/attendance/board-loader";
import type { BoardSnapshot } from "@/lib/attendance/board";

/** Mesai panosunun canlı yenilemesi (Realtime/elle yenile). Kimlik ve şube kapsamı sunucuda doğrulanır. */
export async function fetchAttendanceBoard(): Promise<BoardSnapshot> {
  return loadAttendanceBoard();
}
