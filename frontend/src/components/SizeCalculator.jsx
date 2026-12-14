import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function SizeCalculator({ isOpen, onClose, onSelectSize, config = null }) {
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [fit, setFit] = useState('regular'); // tight, regular, loose
  const [recommendedSize, setRecommendedSize] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [sizeConfig, setSizeConfig] = useState(config);

  // Load admin-managed size config (public read). Falls back to the hardcoded
  // heuristic below if the table is empty or the request fails.
  useEffect(() => {
    if (config) {
      setSizeConfig(config);
      return;
    }
    (async () => {
      try {
        const { data } = await supabase
          .from('size_calculator_config')
          .select('*')
          .eq('active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (data && (data.size_chart?.length || data.measurements?.length)) {
          setSizeConfig(data);
        }
      } catch (err) {
        console.warn('Size config load failed, using default heuristic', err);
      }
    })();
  }, [config]);

  if (!isOpen) return null;

  const calculateSize = (e) => {
    e.preventDefault();
    setIsCalculating(true);

    // Simulate API delay for premium feel
    setTimeout(() => {
      const h = parseInt(height);
      const w = parseInt(weight);

      let size = 'M'; // default

      // Use admin-configured size chart when available: it's an ordered list of
      // { minHeight, maxHeight, minWeight, maxWeight, size } thresholds.
      const chart = sizeConfig?.size_chart;
      const matched = Array.isArray(chart)
        ? chart.find((r) =>
            h >= (r.minHeight ?? -Infinity) && h <= (r.maxHeight ?? Infinity) &&
            w >= (r.minWeight ?? -Infinity) && w <= (r.maxWeight ?? Infinity)
          )
        : null;

      if (matched && matched.size) {
        size = matched.size;
      } else {
        // Fallback heuristic
        if (h < 155 && w < 50) size = 'S';
        else if (h >= 170 && w >= 70) size = 'XL';
        else if (w >= 65 || h >= 165) size = 'L';
        else size = 'M';
      }

      // Adjust for fit preference
      if (fit === 'loose') {
        if (size === 'S') size = 'M';
        else if (size === 'M') size = 'L';
        else if (size === 'L') size = 'XL';
      } else if (fit === 'tight') {
        if (size === 'XL') size = 'L';
        else if (size === 'L') size = 'M';
        else if (size === 'M') size = 'S';
      }

      setRecommendedSize(size);
      setIsCalculating(false);
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={onClose} />
      
      <div className="bg-white w-full max-w-md relative z-10 shadow-2xl rounded-sm overflow-hidden animate-slideUp">
        <div className="bg-brand-forest p-6 flex justify-between items-center text-white">
          <h2 className="text-xl font-serif">Find Your Perfect Fit</h2>
          <button onClick={onClose} className="hover:text-brand-gold transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 md:p-8">
          {!recommendedSize ? (
            <form onSubmit={calculateSize} className="space-y-6">
              <p className="text-sm text-gray-500 text-center mb-6">
                Enter your measurements to get a precise size recommendation tailored to your body type.
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold tracking-widest uppercase text-gray-900 mb-2">Height (cm)</label>
                  <input 
                    type="number" 
                    required 
                    min="120" max="220"
                    value={height} 
                    onChange={e => setHeight(e.target.value)} 
                    className="w-full border-b-2 border-gray-200 py-2 focus:outline-none focus:border-brand-forest bg-transparent transition-colors text-center text-lg" 
                    placeholder="e.g. 165" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold tracking-widest uppercase text-gray-900 mb-2">Weight (kg)</label>
                  <input 
                    type="number" 
                    required 
                    min="30" max="150"
                    value={weight} 
                    onChange={e => setWeight(e.target.value)} 
                    className="w-full border-b-2 border-gray-200 py-2 focus:outline-none focus:border-brand-forest bg-transparent transition-colors text-center text-lg" 
                    placeholder="e.g. 55" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-widest uppercase text-gray-900 mb-3">Preferred Fit</label>
                <div className="grid grid-cols-3 gap-2">
                  {['tight', 'regular', 'loose'].map(option => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setFit(option)}
                      className={`py-2 text-xs font-medium uppercase tracking-wider border transition-all
                        ${fit === option 
                          ? 'border-brand-gold bg-brand-gold/10 text-brand-forest font-bold' 
                          : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                type="submit" 
                disabled={isCalculating || !height || !weight}
                className="w-full bg-brand-forest text-white py-4 font-bold tracking-widest uppercase text-xs hover:bg-brand-gold transition-colors mt-4 disabled:opacity-70 flex justify-center items-center gap-2"
              >
                {isCalculating ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Calculating...
                  </>
                ) : 'Calculate My Size'}
              </button>
            </form>
          ) : (
            <div className="text-center py-6 animate-fadeIn">
              <div className="w-20 h-20 bg-brand-gold/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="text-4xl font-serif text-brand-forest">{recommendedSize}</span>
              </div>
              <h3 className="text-xl font-serif text-gray-900 mb-2">Perfect Fit Found</h3>
              <p className="text-sm text-gray-600 mb-8 max-w-xs mx-auto">
                Based on your measurements and preference for a <span className="font-semibold text-gray-900">{fit}</span> fit, we recommend size <span className="font-semibold text-gray-900">{recommendedSize}</span>.
              </p>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => {
                    setRecommendedSize(null);
                    setHeight('');
                    setWeight('');
                  }}
                  className="flex-1 bg-white border border-gray-300 text-gray-600 py-3 font-semibold tracking-widest uppercase text-[10px] hover:bg-gray-50 transition-colors"
                >
                  Recalculate
                </button>
                <button 
                  onClick={() => {
                    onSelectSize(recommendedSize);
                    onClose();
                  }}
                  className="flex-[2] bg-brand-forest text-white py-3 font-semibold tracking-widest uppercase text-xs hover:bg-brand-gold transition-colors shadow-md"
                >
                  Apply Size {recommendedSize}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      
      <style>{`
        .animate-slideUp {
          animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s ease-out forwards;
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
