export const MARKETPLACE_BASE_PATH = "/marketplace";
export const SITE_URL = "https://kabhiofficial.com/marketplace";
export const ORDERING_URL = "/";

export function sitePath(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalizedPath === "/" ? "" : normalizedPath}`;
}

export function marketplacePath(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${MARKETPLACE_BASE_PATH}${normalizedPath === "/" ? "" : normalizedPath}`;
}
