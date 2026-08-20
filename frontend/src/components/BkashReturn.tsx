import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface BkashReturnProps {
  orderId: string;
  paymentID: string;
}

export default function BkashReturn({ orderId, paymentID }: BkashReturnProps) {
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Confirming your bKash payment...');

  useEffect(() => {
    const execute = async () => {
      if (!orderId || !paymentID) {
        setStatus('error');
        setMessage('Missing payment details. Please contact support with your Order ID.');
        return;
      }
      try {
        const { data, error } = await supabase.functions.invoke('execute-bkash', {
          body: { orderId, paymentID },
        });
        if (error || !data?.success) {
          throw new Error(data?.error || error?.message || 'Payment could not be completed.');
        }
        setStatus('success');
        setMessage('Your payment was successful and your order is confirmed.');
      } catch (err: any) {
        setStatus('error');
        setMessage(err?.message || 'Payment could not be completed.');
      }
    };
    execute();
  }, [orderId, paymentID]);

  return (
    <div className="max-w-xl mx-auto text-center py-12">
      {status === 'processing' && (
        <div className="w-16 h-16 border-4 border-brand-gold border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
      )}
      {status === 'success' && (
        <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
      )}
      {status === 'error' && (
        <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
      )}

      <h1 className="text-3xl font-serif text-brand-forest mb-4">
        {status === 'processing' ? 'Processing...' : status === 'success' ? 'Payment Confirmed' : 'Payment Issue'}
      </h1>
      <p className="text-gray-600 mb-2">{message}</p>
      {orderId && (
        <p className="text-sm font-medium text-brand-forest mb-8">
          Order ID: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{orderId}</span>
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <a href="/account/orders" className="bg-brand-forest text-white px-8 py-3 font-semibold tracking-widest uppercase text-xs hover:bg-brand-gold transition-colors">
          View My Orders
        </a>
        <a href="/" className="border border-brand-forest text-brand-forest px-8 py-3 font-semibold tracking-widest uppercase text-xs hover:bg-brand-forest hover:text-white transition-colors">
          Back to Boutique
        </a>
      </div>
    </div>
  );
}
