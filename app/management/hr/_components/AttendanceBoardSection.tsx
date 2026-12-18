import "server-only";

import { loadAttendanceBoard } from "@/lib/attendance/board-loader";
import AttendanceBoard from "@/app/management/hr/_components/attendance-board/AttendanceBoard";

/** İlk pano görüntüsü sunucuda hazırlanır; sonrası istemcide Realtime ile güncellenir. */
export default async function AttendanceBoardSection({ branchFilter, canFetch }: { branchFilter: string | null; canFetch: boolean }) {
  const snapshot = await loadAttendanceBoard();
  return <AttendanceBoard initialSnapshot={snapshot} branchFilter={branchFilter} canFetch={canFetch} />;
}
