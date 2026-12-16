import type { Dispatch, SetStateAction } from "react";

export interface Product {
  id: string;
  lgs_id: number;
  barcode: string;
  alt_barcodes: string[]; // YENİ EKLENEN
  sku: string;
  name: string;
  category: string;
  is_consumable: boolean;
  max_order_limit: number;
  image_url: string;
  created_at: string;
}

export type ProductFilters = { category: string; type: string };

export type ProductSortConfig = { key: string; direction: string };

export type StateSetter<T> = Dispatch<SetStateAction<T>>;
