// TEMPORARY probe (see src/instrumentation.ts): the real article page, statically cached on
// demand, under a param name without a hyphen. Unlinked; its canonical points at the real
// article. Remove with the probe.
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

export { default, generateMetadata } from "../../articles/[slug]/page";
