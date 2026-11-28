// Voice keys on the server (BBV-53). Two sources, typed keys first:
//   1. keys a user types in Settings → Voice, kept in an encrypted cookie that page scripts cannot read;
//   2. server settings (.env), set by whoever deploys.
// The browser only ever learns "set / not set" and the last characters. Keys never leave the server.
import {
	createCipheriv,
	createDecipheriv,
	createHash,
	randomBytes,
} from "node:crypto";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { KEY_ENV, type KeyFamily } from "../catalog";
import type { KeyStatus } from "../resolve";
import type { Creds } from "./types";

export const KEY_COOKIE = "bbv_voice_keys";

type Stored = Partial<
	Record<KeyFamily, { key: string; region?: string | null }>
>;

let secret: Buffer | null = null;

/** The secret that encrypts typed keys: VOICE_KEYS_SECRET, or one made on first start and kept on disk. */
export function serverSecret(env: NodeJS.ProcessEnv = process.env): Buffer {
	if (secret) return secret;
	const configured = env.VOICE_KEYS_SECRET?.trim();
	if (configured && configured.length >= 32) {
		secret = createHash("sha256").update(configured).digest();
		return secret;
	}
	const dir = env.DATA_DIR?.trim() || join(process.cwd(), ".data");
	const file = join(dir, "voice-secret");
	try {
		if (existsSync(file))
			secret = Buffer.from(readFileSync(file, "utf8").trim(), "hex");
		else {
			mkdirSync(dir, { recursive: true });
			const fresh = randomBytes(32);
			writeFileSync(file, fresh.toString("hex"), { mode: 0o600 });
			chmodSync(file, 0o600);
			secret = fresh;
		}
	} catch {
		// A read-only disk: keys typed now last until the server restarts.
		secret = randomBytes(32);
	}
	return secret;
}

export function seal(data: Stored, key: Buffer = serverSecret()): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", key, iv);
	const body = Buffer.concat([
		cipher.update(JSON.stringify(data), "utf8"),
		cipher.final(),
	]);
	return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unseal(
	value: string | undefined,
	key: Buffer = serverSecret(),
): Stored {
	if (!value) return {};
	try {
		const raw = Buffer.from(value, "base64url");
		const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
		decipher.setAuthTag(raw.subarray(12, 28));
		const text = Buffer.concat([
			decipher.update(raw.subarray(28)),
			decipher.final(),
		]).toString("utf8");
		const parsed = JSON.parse(text) as Stored;
		return typeof parsed === "object" && parsed ? parsed : {};
	} catch {
		// Tampered, from another server, or an old secret: treat as no typed keys.
		return {};
	}
}

const FAMILIES = Object.keys(KEY_ENV) as KeyFamily[];

/** The key and region to use for a family, typed first, then server settings. */
export function credsFor(
	family: KeyFamily,
	typed: Stored,
	env: NodeJS.ProcessEnv = process.env,
): (Creds & { source: "typed" | "server" }) | null {
	const t = typed[family];
	if (t?.key) return { key: t.key, region: t.region ?? null, source: "typed" };
	const e = KEY_ENV[family];
	const key = env[e.key]?.trim();
	if (!key) return null;
	return {
		key,
		region: e.region ? env[e.region]?.trim() || null : null,
		source: "server",
	};
}

/** What the browser may know: set or not, where from, the last characters, the region. */
export function keyStatus(
	typed: Stored,
	env: NodeJS.ProcessEnv = process.env,
	includeFake = false,
): KeyStatus {
	const out: KeyStatus = {};
	for (const f of FAMILIES) {
		if (f === "fake" && !includeFake) continue;
		const c = credsFor(f, typed, env);
		out[f] = {
			set: Boolean(c),
			tail: c ? c.key.slice(-4) : null,
			source: c?.source ?? null,
			region: c?.region ?? null,
		};
	}
	return out;
}

/** A key looks plausible: no spaces, a sensible length. Real checking is the Test button. */
export function plausibleKey(key: string): boolean {
	return /^\S{8,512}$/.test(key);
}

export function isFamily(x: unknown): x is KeyFamily {
	return typeof x === "string" && (FAMILIES as string[]).includes(x);
}
