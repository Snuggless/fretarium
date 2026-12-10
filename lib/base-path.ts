const BASE_PATH_SEGMENT = /^[A-Za-z0-9._~-]+$/;

export function normalizeBasePath(rawBasePath: string | undefined): string {
  const raw = rawBasePath?.trim() ?? "";

  if (raw === "" || raw === "/") {
    return "";
  }

  const withoutSlashes = raw.replace(/^\/+|\/+$/g, "");
  const segments = withoutSlashes.split("/");

  if (
    segments.length === 0 ||
    segments.some(
      (segment) =>
        segment === "" ||
        segment === "." ||
        segment === ".." ||
        !BASE_PATH_SEGMENT.test(segment),
    )
  ) {
    throw new Error(
      "NEXT_PUBLIC_BASE_PATH must be empty or a slash-delimited safe path.",
    );
  }

  return `/${segments.join("/")}`;
}

export const BASE_PATH = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);

export function appPath(path = "/"): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (normalizedPath === "/") {
    return `${BASE_PATH}/`;
  }
  return `${BASE_PATH}${normalizedPath}`;
}

export function assetPath(path: string): string {
  return appPath(path);
}
