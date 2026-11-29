// TEMPORARY probe: static metadata, client component translating through the provider.
import type { Metadata } from "next";
import NotFoundClient from "./nf-client";

export const metadata: Metadata = { title: "404" };

export default function NotFound() {
  return <NotFoundClient />;
}
