// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import sentry from '@sentry/astro';
import partytown from '@astrojs/partytown';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: vercel({ isr: true }),
  image: {
    domains: ['images.unsplash.com', 'hnehrjejdpnmbhsjkhot.supabase.co'],
  },
  vite: {
    plugins: [tailwindcss()]
  },

  integrations: [
    react(),
    sentry({
      project: "javascript-astro",
      org: "nazrat",
      authToken: process.env.SENTRY_AUTH_TOKEN,
    }),
    partytown({
      config: {
        forward: ['dataLayer.push', 'klaviyo.push'],
      },
    })
  ]
});