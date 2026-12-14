// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import sentry from '@sentry/astro';
import partytown from '@astrojs/partytown';

// https://astro.build/config
export default defineConfig({
  // Used for absolute URL generation (canonical, OG, sitemap, structured data)
  site: process.env.SITE_URL || 'https://nazrat.com',
  output: 'server',
  adapter: vercel({ isr: true }),
  image: {
    domains: ['images.unsplash.com', 'hnehrjejdpnmbhsjkhot.supabase.co'],
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      rollupOptions: {
        output: {
          // Split heavy vendors into long-cacheable chunks so product/home
          // pages don't re-download the Supabase SDK or charting libs on every
          // route change. Auth/admin pages still need supabase; the storefront
          // no longer pulls it into its critical path (see phases A/B).
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('@supabase')) return 'vendor-supabase';
            if (id.includes('recharts') || id.includes('d3')) return 'vendor-charts';
            if (id.includes('@tanstack')) return 'vendor-erp-table';
            if (id.includes('algoliasearch') || id.includes('react-instantsearch')) return 'vendor-search';
            if (id.includes('react') || id.includes('scheduler')) return 'vendor-react';
            if (id.includes('sonner') || id.includes('lucide')) return 'vendor-ui';
          }
        }
      }
    }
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