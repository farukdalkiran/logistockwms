import type { CargoProcessType } from "@/app/actions/aras-panel-v2";
import type { PostalMatch } from "@/lib/postal-match";

export type Shipment = {
  id: string;
  file_id: string | null;
  customer_name: string | null;
  mobile_number: string | null;
  street: string | null;
  street_2: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  delivery_number: string;
  sd_document: string | null;
  aras_tracking_number: string | null;
  is_processed_aras: boolean | null;
};
export type Profile = { id: string; filename: string; created_at?: string | null };
export type Group = {
  records: Shipment[];
  primary: Shipment;
  fileId: string;
  count: number;
  uniqueSd: string[];
  processed: boolean;
  /** Gönderinin bulunduğu tüm profiller (aynı numara birden fazla dosyada olabilir). */
  profileIds: string[];
  /** Kayıt geçici havuzda iptal edilmişse kullanıcı kaydetmeden önce uyarılır. */
  cancelled: boolean;
  canSave: boolean;
  postal: PostalMatch;
};
export type ExistingRecord = {
  id: string;
  missing_address: boolean | null;
  is_returned: boolean | null;
  is_cancelled: boolean | null;
  aras_tracking_number: string | null;
  note: string | null;
};
export type LookupResponse = {
  success: true;
  records: Shipment[];
  fileId: string;
  switched: boolean;
  profileIds: string[];
  existing: ExistingRecord | null;
  canSave: boolean;
  postal: PostalMatch;
};
/** Bu oturumda kaydedilenler; yalnızca ekranda tutulur, tarayıcıya yazılmaz. */
export type RecentItem = {
  delivery: string;
  fileId: string;
  name: string;
  type: CargoProcessType;
  detail: string;
  time: string;
};
export type Stats = {
  totalFiles: number;
  total: number;
  processed: number;
  today: number;
};
export type Notice = { message: string; type: "success" | "error" | "info" } | null;
export type Option = { value: string; label: string };
export type DeleteTarget = { id: string; name: string };
