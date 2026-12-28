// Talks to GitHub through the Sprites connector. There is no token here: the gateway knows which Sprite is calling.

const GATEWAY = process.env.SPRITES_GATEWAY ?? 'http://sprite.internal/v1/gateway';

/** Finds a connector's address in the gateway's list, wherever in the reply it sits. */
export function addressIn(list, provider) {
  if (!list || typeof list !== 'object') return null;
  const url = list.gateway_base_url;
  if (typeof url === 'string' && (list.provider === provider || url.includes(`/gateway/${provider}/`))) return url.replace(/\/+$/, '');
  for (const child of Object.values(list)) { const found = addressIn(child, provider); if (found) return found; }
  return null;
}

export async function connect(provider, gateway = GATEWAY) {
  const res = await fetch(`${gateway}/list`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`The Sprites gateway answered ${res.status}.`);
  const base = addressIn(await res.json(), provider);
  if (!base) throw new Error(`No ${provider} connector is open to this Sprite. Add one in the Sprites dashboard and give this Sprite access.`);
  return async (method, path, body) => {
    const r = await fetch(base + path, {
      method,
      headers: { accept: 'application/json', 'user-agent': 'three-knocks', ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) throw new Error(`${provider} answered ${r.status} to ${method} ${path.split('?')[0]}`);
    return r.status === 204 || r.status === 205 ? null : r.json();
  };
}
