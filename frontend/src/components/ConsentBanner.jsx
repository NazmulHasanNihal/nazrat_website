import { useEffect, useState } from 'react';
import { useStore } from '@nanostores/react';
import { locale } from '../store/localeStore';

const CONSENT_STORAGE_KEY = 'nazrat-consent-v1';

function readConsentCookie() {
  if (typeof document === 'undefined') return null;
  const hit = document.cookie.split('; ').find((c) => c.startsWith('nazrat_consent='));
  return hit ? decodeURIComponent(hit.split('=')[1]) : null;
}

export default function ConsentBanner() {
  const lang = useStore(locale);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = readConsentCookie() || localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!saved) {
      setVisible(true);
    }
  }, []);

  const submitChoice = (analytics, marketing, personalization) => {
    try {
      const val = JSON.stringify({ a: analytics ? 1 : 0, m: marketing ? 1 : 0, p: personalization ? 1 : 0 });
      localStorage.setItem(CONSENT_STORAGE_KEY, val);
      document.cookie = `nazrat_consent=${encodeURIComponent(val)}; SameSite=Lax; Path=/; max-age=15552000`;
      if (window.posthog) {
        if (analytics && typeof window.posthog.opt_in_capturing === 'function') {
          window.posthog.opt_in_capturing();
        } else if (!analytics && typeof window.posthog.opt_out_capturing === 'function') {
          window.posthog.opt_out_capturing();
        }
      }
      fetch('/api/engine/privacy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'consent',
          analytics_granted: analytics,
          marketing_granted: marketing,
          personalization_granted: personalization,
        }),
        keepalive: true,
      }).catch(() => {});
    } finally {
      setVisible(false);
    }
  };

  if (!visible) return null;

  const isBn = lang === 'bn';

  return (
    <aside
      aria-label="Privacy and cookie preferences"
      className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-30 rounded-2xl bg-brand-alabaster/95 backdrop-blur-md border border-brand-gold/30 shadow-luxe p-4 text-brand-obsidian"
    >
      <p className="text-xs leading-relaxed text-brand-ink">
        {isBn
          ? 'আমরা আপনার পছন্দের পোশাক সুপারিশ ও সাইটের গতি উন্নত করতে প্রথম-পক্ষের কুকি ব্যবহার করি।'
          : 'We use privacy-first cookies to tailor modest & festive picks and keep the boutique fast.'}{' '}
        <a href="/privacy" className="underline text-brand-forest font-medium">
          {isBn ? 'গোপনীয়তা নীতি' : 'Privacy'}
        </a>
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => submitChoice(false, false, true)}
          className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-brand-forest/20 text-xs font-semibold text-brand-forest hover:bg-brand-champagne transition-colors whitespace-nowrap"
        >
          {isBn ? 'প্রয়োজনীয়' : 'Essential'}
        </button>
        <button
          type="button"
          onClick={() => submitChoice(true, true, true)}
          className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-brand-forest text-white text-xs font-semibold hover:bg-brand-forest-deep transition-colors whitespace-nowrap"
        >
          {isBn ? 'সব গ্রহণ করুন' : 'Accept All'}
        </button>
      </div>
    </aside>
  );
}
