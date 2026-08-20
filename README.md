# NAZRAT – Luxury Fashion E-Commerce Platform

A premium, high-performance, responsive e-commerce web application built using **Astro (hybrid SSG/SSR)** and **React**, backed by **Supabase** database services. The application features a signature design language tailored around luxury, high-fashion styling with custom animations, gamified loyalty tiers, and seamless mobile-first responsiveness.

---

## Key Features

* **Luxury Visual Design**: Curated color palette (signature Forest Green `#2A5C38`, Gold `#C29B4A`, Cream `#FAF8F5`) with modern typography, glassmorphic headers, and subtle micro-interactions.
* **Hybrid SSG/SSR Rendering**: Ultra-fast page loads utilizing Astro static rendering for product listings and server-side rendering for real-time customer dashboards.
* **Adaptive Search Overlay**: An animated mobile search overlay that expands gracefully from left to right, preventing central logo overlap and matching the brand colors.
* **Swipeable Mobile Galleries**: CSS scroll-snap carousel with dot-indicators on mobile details pages, preserving LCP speeds.
* **Dynamic Modals & Drawers**: Scale/fade entrance and exit transitions for the Quick View Modal and Cart Drawer, eliminating abrupt visual jumps.
* **Customer Dashboard & Profile**: User profile details are loaded dynamically from Supabase. Customers can update names, phones, shipping addresses, and upload avatars directly to Supabase storage buckets.
* **Gamified Loyalty System**: 5-Tier loyalty program roadmap (Stylist, Trendsetter, Style Icon, Ambassador, Luxe) mapping earned checkout points to exclusive vouchers and perks.
* **ERP-Ready Architecture**: Structured database SQL models with product SKUs, categories, coupons, and orders tables ready to sync with standard ERP software.

---

## Directory Structure

```text
nazrat_website/
├── database/                # SQL Schema versions & Database migration tracking
│   └── migrations/          
├── supabase/                # Active database migrations & schema setup files
│   ├── schema.sql           # Initial database tables and indexes
│   ├── schema_v2.sql        # Database tables v2 updates
│   ├── schema_v3_fix.sql    # Schema hotfixes and constraints
│   └── schema_v4_gamify.sql # Gamification points & profile extensions
└── frontend/                # Astro & React Front-end Codebase
    ├── src/                 
    │   ├── components/      # Shared React components (Cart, Dashboard, Profile, etc.)
    │   ├── pages/           # Astro file-system routes (Products, Slugs, Checkout)
    │   ├── styles/          # Global theme variables & Tailwind styles
    │   └── store/           # Nanostores reactive state management
    ├── public/              # Public asset images, icons, and SVG wordmarks
    ├── package.json         # Front-end dependencies and npm build scripts
    └── astro.config.mjs     # Astro compiler, SSR adapter, and server setup
```

---

## Database Schemas (Supabase)

The platform is integrated with Supabase PostgreSQL tables:
1. **`profiles`**: Stores full names, phones, addresses, cities, loyalty points, and avatar URLs.
2. **`products`**: Product catalog details (ID, title, price, description, image URL, SKU, category, subcategory, is_new, colors).
3. **`categories`**: Megamenu structure details, slugs, order indexes, and megamenu dropdown layout JSON.
4. **`orders` & `order_items`**: Order purchase history, payment status, tracking details, and items relations.
5. **`coupons`**: Discount promo code tracking (percentage or fixed amount deductions).
6. **`posts`**: Style articles, blog lookbooks, and fashion announcements.

---

## 🔒 Security Warning

> **CRITICAL**: Some secrets (such as the Algolia Admin API key, Supabase anon key, and ERP API key) were previously committed in plaintext to the git history.
> Even though they have been removed from the source code, they remain in the git history. 
> **You MUST rotate these keys immediately** in their respective dashboards (Algolia, Supabase, etc.) before going live.

---

## Getting Started

### 1. Prerequisites
Ensure you have Node.js (v18+) and npm installed.

### 2. Local Setup
1. Clone the repository.
2. Navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```
3. Install the dependencies:
   ```bash
   npm install
   ```
4. Create a `.env` file inside `frontend/` and add your Supabase credentials:
   ```env
   PUBLIC_SUPABASE_URL="https://your-project-id.supabase.co"
   PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
   ```
5. Run the local development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:4321` in your browser.

---

## Production Build & Deployment

To verify and bundle the application for production:
```bash
npm run build
```

The app compiles into server-side entrypoints located in `dist/` ready to run.
* **Vercel**: Select **Astro** as the framework preset, set build command to `npm run build`, and add environment variables in Vercel settings.
* **Netlify**: Connect repository, set build command to `npm run build`, publish directory to `dist/`, and add environment variables in settings.