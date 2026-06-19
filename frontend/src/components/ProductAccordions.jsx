import React, { useState } from 'react';

const AccordionItem = ({ title, children, defaultOpen = false }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-gray-200 py-4">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex justify-between items-center text-left focus:outline-none group"
      >
        <span className="text-sm font-semibold tracking-widest uppercase text-gray-900 group-hover:text-brand-forest transition-colors">
          {title}
        </span>
        <span className="ml-6 flex items-center">
          <svg 
            className={`h-4 w-4 text-gray-400 transform transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>
      
      <div 
        className={`overflow-hidden transition-all duration-500 ease-in-out ${isOpen ? 'max-h-96 opacity-100 mt-4' : 'max-h-0 opacity-0'}`}
      >
        <div className="text-sm text-gray-600 leading-relaxed pb-2">
          {children}
        </div>
      </div>
    </div>
  );
};

export default function ProductAccordions() {
  return (
    <div className="mt-12 w-full">
      <AccordionItem title="The 7-Layer Unboxing Experience" defaultOpen={true}>
        <p>Every NAZRAT piece is treated as a masterpiece. Your order arrives in our signature matte-finish box, wrapped in premium tissue, secured with a custom wax seal, and scented lightly with our bespoke oud fragrance. Included is a hand-signed authenticity card ensuring you receive only genuine luxury.</p>
      </AccordionItem>
      
      <AccordionItem title="Fabric & Care">
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Material:</strong> 100% Premium Unstitched Fabric.</li>
          <li><strong>Wash Care:</strong> Dry clean only to maintain the intricate weave and vibrant dyes.</li>
          <li><strong>Ironing:</strong> Use a low-heat setting or steam gently on the reverse side.</li>
        </ul>
      </AccordionItem>
      
      <AccordionItem title="Shipping & Returns">
        <p className="mb-2"><strong>Standard Delivery:</strong> 2-4 business days across Bangladesh.</p>
        <p className="mb-2"><strong>Express Delivery:</strong> Next-day delivery available in Dhaka for orders placed before 2 PM.</p>
        <p><strong>Returns:</strong> Unstitched fabrics can be returned within 7 days of delivery, provided the original 7-layer packaging is intact and the seal is unbroken.</p>
      </AccordionItem>
    </div>
  );
}
