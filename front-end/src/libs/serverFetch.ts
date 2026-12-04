const DEFAULT_API_URL = "http://localhost:3000";

export function getApiBaseUrl(): string {
  return (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    DEFAULT_API_URL
  );
}

type ServerFetchInit = RequestInit & {
  revalidate?: number;
  token?: string;
};

/** Native fetch for Server Components — avoids client-only axios/session interceptors. */
export async function serverFetch<T>(
  path: string,
  { revalidate, token, headers, ...init }: ServerFetchInit = {},
): Promise<T> {
  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(token || init.cache === "no-store"
      ? { cache: "no-store" as const }
      : revalidate !== undefined
        ? { next: { revalidate } }
        : {}),
  });

  if (!res.ok) {
    throw new Error(`serverFetch ${path} failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}
