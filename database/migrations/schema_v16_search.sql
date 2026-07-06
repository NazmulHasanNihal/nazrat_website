-- Migration: V16 - Advanced Typo-Tolerant Search
-- Uses the pg_trgm extension for fuzzy matching of product titles and categories.

-- 1. Enable the trigram extension for fuzzy text matching
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Create an index to make searches blazingly fast
CREATE INDEX IF NOT EXISTS trgm_idx_products_title ON public.products USING gin (title gin_trgm_ops);

-- 3. Create the RPC (Remote Procedure Call) function for the frontend to call
CREATE OR REPLACE FUNCTION public.search_products(search_term text)
RETURNS SETOF products AS $$
BEGIN
  RETURN QUERY
  SELECT p.*
  FROM public.products p
  WHERE
    p.title ILIKE '%' || search_term || '%'
    OR p.category ILIKE '%' || search_term || '%'
    OR p.title % search_term -- The '%' operator here means "is similar to" using trigrams
  ORDER BY
    -- Order by exact substring matches first, then by similarity score
    (p.title ILIKE '%' || search_term || '%') DESC,
    similarity(p.title, search_term) DESC
  LIMIT 10;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
