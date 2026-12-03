"use server";

import { revalidatePath } from "next/cache";

/** Called after files are sent to / removed from the bucket, so the pages show them right away. */
export async function arquivosAtualizados() {
  revalidatePath("/", "layout");
}
