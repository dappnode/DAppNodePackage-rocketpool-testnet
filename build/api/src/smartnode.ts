import fs from "fs";

// Client for the Smart Node daemon HTTP API (Smart Node >= v1.20).
// The daemon (`rocketpoold node`, native mode) listens on 127.0.0.1:8280 inside
// this container and requires a bearer token stored in its data folder.

const SMARTNODE_API_URL =
  process.env.SMARTNODE_API_URL || "http://127.0.0.1:8280";
const SMARTNODE_TOKEN_FILE =
  process.env.SMARTNODE_TOKEN_FILE || "/rocketpool/data/api-tokens.json";

export type Method = "GET" | "POST";
export type Params = Record<string, string | number | boolean | undefined>;

// Every Smart Node response carries these two fields.
export interface SmartnodeResponse {
  status: "success" | "error";
  error: string;
  [key: string]: any;
}

function readWriteToken(): string {
  const raw = fs.readFileSync(SMARTNODE_TOKEN_FILE, "utf8");
  const file = JSON.parse(raw) as {
    tokens?: { token: string; scope: string }[];
  };
  const record = file.tokens?.find((t) => t.scope === "write");
  if (!record) {
    throw new Error(`No write-scoped token found in ${SMARTNODE_TOKEN_FILE}`);
  }
  return record.token;
}

// Smart Node encodes *big.Int values (wei amounts, etc.) as bare JSON numbers,
// which lose precision in JavaScript above 2^53. Quote every integer literal
// with more than 15 digits so it reaches the UI as an exact decimal string.
export function parseJsonLossless(text: string): any {
  let out = "";
  let i = 0;
  let inString = false;
  while (i < text.length) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (ch === "\\") {
        out += text[i + 1] ?? "";
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i++;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      let j = i + 1;
      while (j < text.length && /[0-9.eE+-]/.test(text[j])) j++;
      const literal = text.slice(i, j);
      const isLargeInteger = /^-?\d{16,}$/.test(literal);
      out += isLargeInteger ? `"${literal}"` : literal;
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return JSON.parse(out);
}

function normalizePath(path: string): string {
  const trimmed = path.trim().replace(/\/+/g, "/").replace(/^\//, "").replace(/\/$/, "");
  const withPrefix = trimmed.startsWith("api/") ? trimmed : `api/${trimmed}`;
  if (!/^api\/[a-z0-9\-/]+$/i.test(withPrefix)) {
    throw new Error(`Invalid Smart Node API path: ${path}`);
  }
  return `/${withPrefix}`;
}

function toSearchParams(params: Params = {}): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value));
  }
  return search;
}

export async function call(
  method: Method,
  path: string,
  params: Params = {}
): Promise<SmartnodeResponse> {
  const url = `${SMARTNODE_API_URL}${normalizePath(path)}`;
  const search = toSearchParams(params);
  let token: string;
  try {
    token = readWriteToken();
  } catch (e) {
    return {
      status: "error",
      error: `Smart Node API token not available yet: ${(e as Error).message}`,
    };
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  let response: globalThis.Response;
  try {
    if (method === "GET") {
      const query = search.toString();
      response = await fetch(query ? `${url}?${query}` : url, { headers });
    } else {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      response = await fetch(url, {
        method: "POST",
        headers,
        body: search.toString(),
      });
    }
  } catch (e) {
    return {
      status: "error",
      error: `Smart Node API is not reachable (${(e as Error).message}). It may still be starting up.`,
    };
  }

  const text = await response.text();
  try {
    return parseJsonLossless(text);
  } catch {
    return {
      status: "error",
      error: `Unexpected response from Smart Node (HTTP ${response.status}): ${text.slice(0, 300)}`,
    };
  }
}

export const get = (path: string, params?: Params) => call("GET", path, params);
export const post = (path: string, params?: Params) =>
  call("POST", path, params);
