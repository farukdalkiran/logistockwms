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
