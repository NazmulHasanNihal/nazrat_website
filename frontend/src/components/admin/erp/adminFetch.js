export async function adminFetch(url, options = {}) {
  const csrfMeta = typeof document !== 'undefined'
    ? document.querySelector('meta[name="csrf-token"]')
    : null;
  const csrfToken = csrfMeta ? csrfMeta.getAttribute('content') : '';

  const headers = {
    'Content-Type': 'application/json',
    ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(url, { ...options, headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || json.message || `Request failed (${res.status})`);
  }
  return json;
}
