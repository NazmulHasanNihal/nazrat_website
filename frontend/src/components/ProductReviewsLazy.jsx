import React, { useEffect, useState, Suspense, lazy } from 'react';

// Lazy-load the review section (≈102KB) only when it scrolls into view.
const ProductReviews = lazy(() => import('./ProductReviews.jsx'));

export default function ProductReviewsLazy({ productId }) {
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const reveal = () => setShouldLoad(true);
    document.addEventListener('reviews:visible', reveal);
    // If the event already fired before hydration, load immediately.
    if (shouldLoad) setShouldLoad(true);
    return () => document.removeEventListener('reviews:visible', reveal);
  }, []);

  if (!shouldLoad) return null;

  return (
    <Suspense fallback={<div className="py-8 text-center text-sm text-gray-400">Loading reviews…</div>}>
      <ProductReviews productId={productId} />
    </Suspense>
  );
}
