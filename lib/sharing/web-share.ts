export type WebSharePayload = Readonly<{
  title: string;
  text: string;
  url: string;
}>;

export type WebShareResult = "shared" | "cancelled" | "failed";

export interface WebShareNavigator {
  share?: (payload: ShareData) => Promise<void>;
  canShare?: (payload: ShareData) => boolean;
}

export function supportsWebShare(
  payload: WebSharePayload,
  browserNavigator: WebShareNavigator | undefined = getBrowserNavigator(),
): boolean {
  if (browserNavigator === undefined) {
    return false;
  }

  try {
    if (typeof browserNavigator.share !== "function") {
      return false;
    }
    if (browserNavigator.canShare === undefined) {
      return true;
    }
    if (typeof browserNavigator.canShare !== "function") {
      return false;
    }
    return browserNavigator.canShare(payload) === true;
  } catch {
    return false;
  }
}

export async function shareWebPayload(
  payload: WebSharePayload,
  browserNavigator: WebShareNavigator | undefined = getBrowserNavigator(),
): Promise<WebShareResult> {
  try {
    if (typeof browserNavigator?.share !== "function") {
      return "failed";
    }
    await browserNavigator.share(payload);
    return "shared";
  } catch (error: unknown) {
    return isAbortError(error) ? "cancelled" : "failed";
  }
}

function getBrowserNavigator(): WebShareNavigator | undefined {
  return typeof navigator === "undefined" ? undefined : navigator;
}

function isAbortError(error: unknown): boolean {
  if ((typeof error !== "object" || error === null) && typeof error !== "function") {
    return false;
  }

  try {
    return Reflect.get(error, "name") === "AbortError";
  } catch {
    return false;
  }
}
