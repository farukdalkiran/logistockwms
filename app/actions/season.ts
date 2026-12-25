"use server";

import { requireActor } from "@/lib/auth/page-actor";
import { arrangeOrnaments, isNewYearTheme, ornamentLabels } from "@/lib/season";

export type TreeOrnament = { label: string; isMe: boolean };

/**
 * Yılbaşı ağacındaki isimler. Ağaçta tüm ekip yer aldığı için şube filtresi
 * bilinçli olarak yoktur; bu yüzden yalnızca kısa ad döner (soyad, kimlik ve
 * şube tarayıcıya gönderilmez) ve tema dışında liste boştur.
 */
export async function getTreeOrnaments(): Promise<TreeOrnament[]> {
  if (!isNewYearTheme()) return [];
  try {
    const actor = await requireActor();
    const { data, error } = await actor.db
      .from("employees")
      .select("id, full_name")
      .eq("is_active", true);
    if (error) throw error;

    const people = (data ?? []).filter((person) => person.full_name?.trim());
    const labels = ornamentLabels(people.map((person) => person.full_name));
    return arrangeOrnaments<TreeOrnament>(
      people.map((person, i) => ({ label: labels[i], isMe: person.id === actor.employeeId })),
      (label) => ({ label, isMe: false }),
    );
  } catch (err) {
    console.error("Yılbaşı ağacı isimleri alınamadı:", err);
    return [];
  }
}
