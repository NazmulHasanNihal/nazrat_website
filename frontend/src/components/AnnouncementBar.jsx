import React, { useState } from 'react';

// Server-fed text only — no client Supabase SDK. Header.astro passes
// `initialText` from the SSR store_settings query, so no fetch is needed.
export default function AnnouncementBar({ initialText }) {
  const [announcement] = useState(
    initialText || "Complimentary Premium 7-Layer Box Packaging on Orders Over ৳5,000"
  );

  if (!announcement) return null;

  return (
    <div className="bg-[#E5D3B3] text-neutral-900 text-[10px] md:text-xs tracking-[0.2em] uppercase py-2.5 px-4 text-center font-medium w-full z-50">
      <div className="opacity-100 transition-opacity duration-500 ease-in-out">
        {announcement}
      </div>
    </div>
  );
}
