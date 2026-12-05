// Client address → rate-limit subject (§8.4). Never stored; only hashed into a transient, daily-salted key.

/**
 * The unit a per-IP limit counts: the IPv4 address itself, or the /64 prefix of an IPv6 address. A single IPv6
 * subscriber usually gets a whole /64 (2^64 addresses), so limiting individual IPv6 addresses is no limit at all.
 * IPv4-mapped IPv6 addresses (`::ffff:192.0.2.1`) count as their IPv4 address. Anything unparseable is used as is.
 */
export function rateLimitSubject(ip: string): string {
  const raw = ip.trim().toLowerCase();
  if (!raw.includes(':')) return raw;
  const addr = raw.replace(/^\[|\]$/g, '').split('%')[0]!; // brackets, zone id
  const groups = expandIpv6(addr);
  if (groups === null) return raw;
  if (groups.slice(0, 5).every((g) => g === '0') && groups[5] === 'ffff') {
    const hi = parseInt(groups[6]!, 16);
    const lo = parseInt(groups[7]!, 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return `${groups.slice(0, 4).join(':')}::/64`;
}

/** The eight 16-bit groups of an IPv6 address (no leading zeros), or null if it does not parse. */
function expandIpv6(addr: string): string[] | null {
  let text = addr;
  // A trailing dotted IPv4 part becomes two groups.
  const v4 = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (v4) {
    const b = v4.slice(1, 5).map(Number);
    if (b.some((x) => x > 255)) return null;
    text = `${text.slice(0, v4.index)}${((b[0]! << 8) | b[1]!).toString(16)}:${((b[2]! << 8) | b[3]!).toString(16)}`;
  }
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const part = (s: string): string[] => (s === '' ? [] : s.split(':'));
  const head = part(halves[0]!);
  const tail = halves.length === 2 ? part(halves[1]!) : [];
  const fill = 8 - head.length - tail.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? fill : 0).fill('0'), ...tail];
  if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16).toString(16));
}
