import React, { useEffect, useState, Suspense, lazy } from 'react';
import { useStore } from '@nanostores/react';
import { isSearchOpen } from '../store/uiStore';

// Lazy-load the heavy Algolia/react-instantsearch bundle (≈177KB) only when the
// user actually opens search — keeps it out of the initial page payload.
const LiveSearch = lazy(() => import('./LiveSearch.jsx'));

export default function LiveSearchLazy() {
  const isOpen = useStore(isSearchOpen);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (isOpen) setShouldLoad(true);
  }, [isOpen]);

  if (!shouldLoad) return null;

  return (
    <Suspense fallback={null}>
      <LiveSearch />
    </Suspense>
  );
}
