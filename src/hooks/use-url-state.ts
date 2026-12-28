"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

/**
 * List state (page, filters) that lives in the URL query — without `useSearchParams`.
 *
 * Why not `useSearchParams`: on a prerendered page it makes the whole component fall back to
 * client rendering, which would drop the article list from the cached HTML that search
 * engines read. Here the server (and the first paint) always render the default, and the
 * query string is applied right after.
 *
 * What it buys: the state used to be plain `useState`, so opening an article from page 3
 * and pressing Back returned to page 1 with the filter gone. The address bar now carries
 * `?page=3&tags=12`, the browser restores it on Back, and the list comes back as it was
 * (instantly, from the query cache).
 */

interface Codec<T> {
  /** `null` = parameter absent. Must return the default for null / invalid input. */
  parse: (raw: string | null) => T;
  /** Return null to drop the parameter from the URL (the default value). */
  serialize: (value: T) => string | null;
}

function readParam(key: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(key);
}

const subscribeNever = () => () => {};

/**
 * False while this component hydrates server HTML, true when it is created in the browser
 * (client-side navigation, Back/Forward) — only then may the first render read the URL.
 * Asked per component: a list inside a Suspense boundary hydrates after the rest of the app,
 * and an app-wide "hydrated" flag made it render page 3 over the server's page 1.
 */
function useMountedInBrowser(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

export function useUrlState<T>(
  key: string,
  codec: Codec<T>,
): [T, (value: T) => void] {
  const codecRef = useRef(codec);
  codecRef.current = codec;

  const mountedInBrowser = useMountedInBrowser();
  const [value, setValue] = useState<T>(() =>
    codec.parse(mountedInBrowser ? readParam(key) : null),
  );

  // First load of a URL that already carries the parameter
  useEffect(() => {
    const fromUrl = readParam(key);
    if (fromUrl !== null) setValue(codecRef.current.parse(fromUrl));
  }, [key]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      const url = new URL(window.location.href);
      const raw = codecRef.current.serialize(next);
      if (raw === null) url.searchParams.delete(key);
      else url.searchParams.set(key, raw);
      // replaceState: paging through a list should not add a Back step per page
      window.history.replaceState(window.history.state, "", url);
    },
    [key],
  );

  return [value, update];
}

/** `?page=3` — 1-based, absent for page 1. */
export const pageCodec: Codec<number> = {
  parse: (raw) => {
    const page = raw && /^\d{1,5}$/.test(raw) ? Number(raw) : 1;
    return page >= 1 ? page : 1;
  },
  serialize: (page) => (page > 1 ? String(page) : null),
};

/** `?tags=12,40` — numeric ids, absent when nothing is selected. */
export const idListCodec: Codec<number[]> = {
  parse: (raw) =>
    raw
      ? raw
          .split(",")
          .filter((part) => /^\d{1,9}$/.test(part))
          .map(Number)
          .slice(0, 20)
      : [],
  serialize: (ids) => (ids.length > 0 ? ids.join(",") : null),
};
