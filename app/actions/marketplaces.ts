"use server";

import { revalidatePath } from "next/cache";
import { requirePageActor } from "@/lib/auth/page-actor";
import { createLabel, createStore, ORDERS_PATH, safeMessage, STORES_PATH, updateStore } from "@/lib/marketplaces/server";
import type { PrintableLabel } from "@/lib/marketplaces/types";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

export async function createMarketplaceStore(input: {
  marketplace: string; name: string; logo: string | null; credentials: Record<string, string>;
}): Promise<Result> {
  try {
    await requirePageActor(STORES_PATH);
    await createStore(input ?? {});
    revalidatePath(STORES_PATH);
    return { ok: true, data: null };
  } catch (error) {
    return { ok: false, error: safeMessage(error) };
  }
}

export async function updateMarketplaceStore(input: {
  id: string; name: string; logo: string | null; isActive: boolean; credentials: Record<string, string> | null;
}): Promise<Result> {
  try {
    await requirePageActor(STORES_PATH);
    await updateStore(input ?? {});
    revalidatePath(STORES_PATH);
    return { ok: true, data: null };
  } catch (error) {
    return { ok: false, error: safeMessage(error) };
  }
}

export async function printMarketplaceLabel(orderId: string, format: string): Promise<Result<PrintableLabel>> {
  try {
    await requirePageActor(ORDERS_PATH);
    return { ok: true, data: await createLabel(orderId, format) };
  } catch (error) {
    return { ok: false, error: safeMessage(error) };
  }
}
