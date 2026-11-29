import { notFound } from "next/navigation";

/**
 * Developer playgrounds: raw API explorers and a page that casts real votes. They were
 * reachable by anyone who knew the URL (/fixtures, /odds, /timezone, /vote). Outside
 * `next dev` the whole group answers 404.
 */
export default function TestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  return children;
}
