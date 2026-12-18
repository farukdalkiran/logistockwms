import "server-only";

import { loadAttendanceBoard } from "@/lib/attendance/board-loader";
import AttendanceBoard from "@/app/management/hr/_components/attendance-board/AttendanceBoard";

/** İlk pano görüntüsü sunucuda hazırlanır; sonrası Yenile butonu veya okutma ile güncellenir. */
export default async function AttendanceBoardSection({ canFetch }: { canFetch: boolean }) {
  const snapshot = await loadAttendanceBoard();
  return <AttendanceBoard initialSnapshot={snapshot} canFetch={canFetch} />;
}
