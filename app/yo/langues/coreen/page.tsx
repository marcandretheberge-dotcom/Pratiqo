import type { Metadata } from "next";
import { buildYoPratiqoMetadata } from "@/lib/yo/yopratiqoSeo";
export { default } from "./parcours/page";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string }> }): Promise<Metadata> {
  return buildYoPratiqoMetadata("koreanLanding", (await searchParams).lang);
}
