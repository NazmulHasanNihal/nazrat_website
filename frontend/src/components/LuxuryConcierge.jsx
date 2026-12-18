import { useStore } from '@nanostores/react';
import { Sparkles, X, Scissors, Crown, Clock, MessageSquare } from 'lucide-react';
import { isConciergeOpen, conciergePrefillQuery, closeConcierge } from '../store/uiStore';

export default function LuxuryConcierge() {
  const isOpen = useStore(isConciergeOpen);
  const prefillQuery = useStore(conciergePrefillQuery);

  // Official NAZRAT WhatsApp Styling Hotline Number (env-configurable)
  const whatsappNumber = import.meta.env.PUBLIC_WHATSAPP_NUMBER || "8801700000000";

  const handleWhatsAppChat = (topic) => {
    const querySuffix = prefillQuery ? ` (Looking for: "${prefillQuery}")` : '';
    const text = encodeURIComponent(
      `Hello NAZRAT Stylist, I am browsing your online boutique and would like assistance with ${topic}${querySuffix}.`
    );
    window.open(`https://wa.me/${whatsappNumber}?text=${text}`, '_blank');
    closeConcierge();
  };

  return (
    <div className="fixed bottom-6 left-6 z-40">
      {/* Floating Concierge Badge */}
      <button
        type="button"
        onClick={() => isConciergeOpen.set(!isOpen)}
        aria-label="NAZRAT VIP Styling Concierge"
        className="group relative flex items-center gap-2.5 bg-brand-forest text-white px-4 py-2 rounded-full shadow-luxe-lg hover:bg-brand-forest-deep transition-[background-color,transform] duration-300 hover:scale-105 active:scale-95 border border-brand-gold/40 whitespace-nowrap shrink-0"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-gold opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-gold"></span>
        </span>
        <img
          src="/logo/mascot/dragonfly.webp"
          alt="NAZRAT VIP Concierge"
          width={28}
          height={22}
          loading="lazy"
          decoding="async"
          className="object-contain mascot-float"
        />
        <span className="text-[11px] font-bold tracking-[0.14em] uppercase hidden sm:inline">
          VIP Concierge
        </span>
      </button>

      {/* Concierge Modal Drawer */}
      {isOpen && (
        <>
          <div 
            className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity"
            onClick={closeConcierge}
          />
          <div className="absolute bottom-14 left-0 w-80 sm:w-96 bg-brand-alabaster/95 backdrop-blur-2xl rounded-3xl shadow-luxe-lg border border-black/5 p-6 z-50 animate-fadeIn overflow-hidden">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-black/5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-brand-forest text-white flex items-center justify-center shadow-sm border border-brand-gold/40 p-1">
                  <img
                    src="/logo/mascot/dragonfly.webp"
                    alt="NAZRAT Crest"
                    width={32}
                    height={25}
                    loading="lazy"
                    decoding="async"
                    className="object-contain"
                  />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-forest-deep font-serif">
                    NAZRAT Styling Desk
                  </h3>
                  <p className="text-[10px] text-gray-500 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-brand-gold" />
                    <span>Stylists Active (10 AM – 10 PM BDT)</span>
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={closeConcierge}
                className="text-gray-400 hover:text-brand-forest p-1 rounded-full hover:bg-black/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content & Inquiry Options */}
            <div className="py-4 space-y-2.5">
              {prefillQuery && (
                <button
                  type="button"
                  onClick={() => handleWhatsAppChat(`finding "${prefillQuery}"`)}
                  className="w-full text-left p-3 rounded-2xl bg-brand-forest text-white hover:bg-brand-forest-deep transition-colors flex items-center gap-3 shadow-luxe"
                >
                  <MessageSquare className="w-4 h-4 text-brand-gold shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold uppercase tracking-wider text-brand-gold-soft">Ask Stylist About Search</div>
                    <div className="text-xs text-brand-cream truncate">Request “{prefillQuery}” via WhatsApp</div>
                  </div>
                </button>
              )}
              <p className="text-xs text-brand-ink leading-relaxed font-normal">
                Connect instantly with our in-house fashion curators via WhatsApp for fabric matching, custom stitching, and bridal styling.
              </p>

              <button
                type="button"
                onClick={() => handleWhatsAppChat("Fabric Consultation & Sizing")}
                className="w-full text-left p-3 rounded-2xl bg-white hover:bg-brand-champagne/60 border border-brand-forest/10 hover:border-brand-gold/50 transition-colors duration-200 flex items-center justify-between group shadow-luxe-soft"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-brand-gold shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-brand-obsidian uppercase tracking-wide group-hover:text-brand-forest">Fabric Advice</h4>
                    <p className="text-xs text-brand-muted">Pure silk, lawn weight &amp; drape consultation</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleWhatsAppChat("Custom Stitching & Tailoring")}
                className="w-full text-left p-3 rounded-2xl bg-white hover:bg-brand-champagne/60 border border-brand-forest/10 hover:border-brand-gold/50 transition-colors duration-200 flex items-center justify-between group shadow-luxe-soft"
              >
                <div className="flex items-center gap-3">
                  <Scissors className="w-4 h-4 text-brand-forest shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-brand-obsidian uppercase tracking-wide group-hover:text-brand-forest">Custom Stitching</h4>
                    <p className="text-xs text-brand-muted">Bespoke necklines, sleeves &amp; pant cuts</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleWhatsAppChat("Bridal & Festive Trousseau Orders")}
                className="w-full text-left p-3 rounded-2xl bg-white hover:bg-brand-champagne/60 border border-brand-forest/10 hover:border-brand-gold/50 transition-colors duration-200 flex items-center justify-between group shadow-luxe-soft"
              >
                <div className="flex items-center gap-3">
                  <Crown className="w-4 h-4 text-brand-gold shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-brand-obsidian uppercase tracking-wide group-hover:text-brand-forest">Bridal Trousseau</h4>
                    <p className="text-xs text-brand-muted">Curated festive bridal ensembles &amp; jewellery</p>
                  </div>
                </div>
              </button>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-brand-forest/10 text-center">
              <span className="text-xs text-brand-muted uppercase tracking-wider font-medium">
                Direct WhatsApp VIP Concierge • Fast Reply
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
