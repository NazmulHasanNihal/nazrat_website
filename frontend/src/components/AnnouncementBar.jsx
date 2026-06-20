import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function AnnouncementBar({ initialText }) {
  const [announcement, setAnnouncement] = useState(initialText || "Complimentary Premium 7-Layer Box Packaging on Orders Over ৳5,000");

  useEffect(() => {
    if (initialText !== undefined && initialText !== null && initialText !== "") return;

    async function fetchAnnouncement() {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('announcement_text')
          .eq('id', 1)
          .single();
        
        if (data && data.announcement_text) {
          setAnnouncement(data.announcement_text);
        }
      } catch (err) {
        console.error("Error fetching announcement:", err);
      }
    }
    fetchAnnouncement();
  }, [initialText]);

  if (!announcement) return null;

  return (
    <div className="bg-[#E5D3B3] text-neutral-900 text-[10px] md:text-xs tracking-[0.2em] uppercase py-2.5 px-4 text-center font-medium w-full z-50">
      <div className="opacity-100 transition-opacity duration-500 ease-in-out">
        {announcement}
      </div>
    </div>
  );
}
