const KEY = "medestimate.next";

/** Only same-site paths are allowed as a post-sign-in destination. */
export const safePath = (value: string | null | undefined, fallback = "/dashboard") =>
  value && value.startsWith("/") && !value.startsWith("//") ? value : fallback;

export const rememberNextPath = (path: string) => {
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    // ignore
  }
};

export const takeNextPath = (): string | null => {
  try {
    const value = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return value ? safePath(value) : null;
  } catch {
    return null;
  }
};
