/**
 * Deterministic canonical JSON serialization & hashing.
 * Architecturally adapted from doorlessai/stickman-video-director
 * (scripts/canonical-json.mjs, MIT License).
 * Object member order and JSON whitespace have no meaning; array order does.
 */

export function sortJsonDeterministically(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonDeterministically);
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const ordered: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const val = record[key];
      if (val !== undefined) {
        ordered[key] = sortJsonDeterministically(val);
      }
    }
    return ordered;
  }
  return value;
}

export function canonicalJsonStringify(value: unknown, pretty = false): string {
  const ordered = sortJsonDeterministically(value);
  return pretty ? JSON.stringify(ordered, null, 2) : JSON.stringify(ordered);
}

/**
 * Deterministic 32-bit FNV-1a hash formatted as 8-char hex string.
 * Browser & Node compatible with zero external crypto dependencies.
 */
export function deterministicHashHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
