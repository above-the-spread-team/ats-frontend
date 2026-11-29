// TEMPORARY probe (see src/instrumentation.ts): the real article page, statically cached on
// demand. Unlinked; its canonical points at the real article. Remove with the probe.
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

export { default, generateMetadata } from "../../articles/[new-id]/page";
