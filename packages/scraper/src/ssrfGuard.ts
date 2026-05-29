import dns from "node:dns/promises";
import net from "node:net";

const CARS24_HOST_RE = /(^|\.)cars24\.com$/i;

export function assertSafePublicUrl(input: string, options: { restrictToCars24?: boolean } = {}): URL {
  const url = new URL(input);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only public http/https URLs are supported.");
  }
  if (url.username || url.password) {
    throw new Error("URLs with embedded credentials are not allowed.");
  }
  const hostname = url.hostname.toLowerCase();
  if (isLocalOrPrivateHostname(hostname)) {
    throw new Error("Localhost and private network URLs are not allowed.");
  }
  if (options.restrictToCars24 !== false && !CARS24_HOST_RE.test(hostname)) {
    throw new Error("Only public Cars24 listing URLs are allowed in URL mode.");
  }
  return url;
}

export async function assertResolvedPublicAddress(hostname: string): Promise<void> {
  if (isLocalOrPrivateHostname(hostname)) {
    throw new Error("Private hostnames are not allowed.");
  }
  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: false });
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        throw new Error("URL resolves to a private network address.");
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("private")) {
      throw error;
    }
    throw new Error("Could not safely resolve URL hostname.");
  }
}

export function isLocalOrPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "localhost" || lower.endsWith(".localhost")) return true;
  if (lower === "0.0.0.0" || lower === "::" || lower === "::1") return true;
  if (net.isIP(lower)) return isPrivateIp(lower);
  return false;
}

export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      a === 0
    );
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    return (
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80") ||
      normalized === "::"
    );
  }
  return true;
}
