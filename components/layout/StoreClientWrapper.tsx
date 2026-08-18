// @ts-nocheck
'use client';

import { useEffect } from 'react';
import { StoreProvider } from '../../context/StoreContext';
import LenisProvider from '../providers/LenisProvider';
import dynamic from 'next/dynamic';

const CanvasScene = dynamic(() => import('../canvas/CanvasScene'), {
  ssr: false,
});

export default function StoreClientWrapper({ children }) {
  // Asegurar que el ServiceWorker se actualice sin quedarse pegado en caché vieja
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.update().catch(() => {});
        }
      });
    }
  }, []);

  return (
    <LenisProvider>
      <StoreProvider>
        <CanvasScene />
        {children}
      </StoreProvider>
    </LenisProvider>
  );
}

