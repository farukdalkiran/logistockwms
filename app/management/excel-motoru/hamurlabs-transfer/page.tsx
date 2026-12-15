import type { Metadata } from "next";
import HamurlabsTransferPlanner from "../../../hamurlabs-transfer/_components/HamurlabsTransferPlanner";

export const metadata: Metadata = {
  title: "HamurLabs Transfer Planlayıcı | Excel Motoru | LogiStock WMS",
  description: "Merkez Depo - Online Depo Excel stok karşılaştırması ve onaylı transfer dosyaları.",
};

export default function HamurlabsTransferRoute() {
  return <HamurlabsTransferPlanner />;
}
