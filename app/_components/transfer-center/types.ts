export interface TransferData {
  id: string;
  transfer_code: string;
  status: string;
  created_at: string;
  from_branch_name: string;
  to_branch_name: string;
  picker_name: string;
}

export interface TransferItemDetail {
  id: string;
  product_id: string;
  barcode: string;
  sku: string;
  name: string;
  category: string;
  is_consumable: boolean;
  image_url: string | null;
  requested_qty: number;
  approved_qty: number;
  sent_qty: number;
  received_qty: number;
}

export interface TransferFullDetail {
  id: string;
  transfer_code: string;
  status: string;
  created_at: string;
  updated_at: string | null;
  tracking_barcode: string;
  from_branch: string;
  to_branch: string;
  carrier_name: string;
  carrier_type: string;
  actors: {
    creator: { isAssigned: boolean; name: string; title: string; time: string };
    picker: { isAssigned: boolean; name: string; title: string };
    completer: { isCompleted: boolean; name: string; title: string; time: string | null };
  };
  items: TransferItemDetail[];
  timeline: {
    id: string;
    action_type: string;
    description: string;
    created_at: string;
    employee_name: string;
  }[];
}

export interface TransferStatusStats {
  yolda: number;
  toplaniyor: number;
  bekliyor: number;
  tamamlandi: number;
}

export interface TransferItemTotals {
  requested: number;
  approved: number;
  sent: number;
  received: number;
  discrepancies: number;
}

export type TransferDetailTab = "ITEMS" | "TIMELINE";
