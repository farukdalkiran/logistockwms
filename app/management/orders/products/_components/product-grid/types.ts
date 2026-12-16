export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  image_url?: string;
  consumables?: boolean;
  comsunables?: boolean;
  is_consumable?: boolean;
  item_class?: string;
  order_unit?: string;
  units_per_unit?: number | null;
  max_order_limit?: number | null;
}
