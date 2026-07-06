import React from 'react';
import { useStore } from '@nanostores/react';
import { activeCurrency, formatCurrency } from '../store/currencyStore';

export default function PriceDisplay({ amount, className = '' }) {
  const currency = useStore(activeCurrency);
  return <span className={className}>{formatCurrency(amount, currency)}</span>;
}
