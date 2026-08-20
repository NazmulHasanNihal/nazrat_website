import React, { useState } from 'react';
import { Package, Sparkles, ShieldCheck, Ruler } from 'lucide-react';

const AccordionItem = ({ title, icon: Icon, children, defaultOpen = false }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-black/5 py-4">
      <button 
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full flex justify-between items-center text-left focus:outline-none group py-1"
      >
        <span className="text-xs font-bold tracking-[0.16em] uppercase text-brand-forest-deep group-hover:text-brand-gold transition-colors flex items-center gap-2.5">
          {Icon && <Icon className="w-4 h-4 text-brand-gold shrink-0" />}
          <span>{title}</span>
        </span>
        <span className="ml-4 flex items-center text-gray-400 group-hover:text-brand-gold transition-colors">
          <svg 
            className={`h-4 w-4 transform transition-transform duration-300 ${isOpen ? 'rotate-180 text-brand-forest' : ''}`} 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>
      
      <div 
        className={`overflow-hidden transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen ? 'max-h-[500px] opacity-100 mt-3.5' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="text-xs text-gray-600 leading-relaxed pb-2 font-light">
          {children}
        </div>
      </div>
    </div>
  );
};

export default function ProductAccordions() {
  return (
    <div className="mt-10 w-full divide-y divide-black/5">
      <AccordionItem title="Unstitched Cut & Yardage Breakdown" icon={Ruler} defaultOpen={true}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-brand-champagne/40 rounded-xl border border-black/5 mb-3">
          <div className="text-center p-2.5 bg-white/80 rounded-lg">
            <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest">Shirt (Kameez)</span>
            <span className="text-xs font-bold text-brand-forest mt-0.5 block">3.00 Meters</span>
            <span className="text-[10px] text-gray-400">Embroidered Front & Back</span>
          </div>
          <div className="text-center p-2.5 bg-white/80 rounded-lg">
            <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest">Dupatta</span>
            <span className="text-xs font-bold text-brand-forest mt-0.5 block">2.50 Meters</span>
            <span className="text-[10px] text-gray-400">Pure Silk / Chiffon Pallu</span>
          </div>
          <div className="text-center p-2.5 bg-white/80 rounded-lg">
            <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest">Trouser (Salwar)</span>
            <span className="text-xs font-bold text-brand-forest mt-0.5 block">2.50 Meters</span>
            <span className="text-[10px] text-gray-400">Premium Dyed Cambric</span>
          </div>
        </div>
        <p className="text-[11px] text-gray-500 italic">
          *All fabrics are pre-shrunk and generous in cut to accommodate custom bespoke silhouettes (Straight cut, A-line, Anarkali).
        </p>
      </AccordionItem>
      
      <AccordionItem title="The 7-Layer Luxury Unboxing" icon={Package}>
        <p className="mb-2">
          Every NAZRAT piece arrives in our signature embossed luxury keepsake box, wrapped in acid-free botanical tissue, sealed with a handcrafted gold wax stamp, and delicately scented with our private reserve oud mist.
        </p>
        <p className="text-[11px] text-brand-gold-ochre font-medium">
          Includes an individually serialized Certificate of Authenticity and styling care envelope.
        </p>
      </AccordionItem>
      
      <AccordionItem title="Care & Preservation Guidelines" icon={Sparkles}>
        <ul className="list-disc pl-4 space-y-1.5 text-xs text-gray-600">
          <li><strong>Dry Clean Only:</strong> Preserves delicate zari threadwork, sequence hand-embroidery, and organic dyes.</li>
          <li><strong>Steam Ironing:</strong> Iron on reverse side using low-medium heat setting with a protective cloth barrier.</li>
          <li><strong>Storage:</strong> Store folded inside our breathable muslin storage pouch away from direct moisture.</li>
        </ul>
      </AccordionItem>
      
      <AccordionItem title="Concierge Delivery & 7-Day Returns" icon={ShieldCheck}>
        <div className="space-y-1.5 text-xs text-gray-600">
          <p><strong>Dhaka Metro:</strong> Next-day priority delivery (Free on orders over ৳5,000).</p>
          <p><strong>Nationwide Bangladesh:</strong> 2 to 3 business days via verified temperature-controlled logistics.</p>
          <p><strong>Seamless Returns:</strong> 7-day hassle-free return window provided the wax security seal remains intact.</p>
        </div>
      </AccordionItem>
    </div>
  );
}
