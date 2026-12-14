export function setAuthCookies(accessToken: string, refreshToken: string): void {
  if (typeof document === 'undefined') return;
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  const maxAge = 60 * 60 * 24 * 7;
  document.cookie = `sb-access-token=${encodeURIComponent(accessToken)}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
  document.cookie = `sb-refresh-token=${encodeURIComponent(refreshToken)}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
}

export function clearAuthCookies(): void {
  if (typeof document === 'undefined') return;
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `sb-access-token=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
  document.cookie = `sb-refresh-token=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
}
