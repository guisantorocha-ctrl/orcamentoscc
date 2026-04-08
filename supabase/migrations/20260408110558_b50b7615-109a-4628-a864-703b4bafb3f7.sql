
CREATE TABLE public.imported_price_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text,
  name text NOT NULL,
  price_daily numeric DEFAULT 0,
  price_weekly numeric DEFAULT 0,
  price_biweekly numeric DEFAULT 0,
  price_monthly numeric DEFAULT 0,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.imported_price_rows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read imported_price_rows" ON public.imported_price_rows FOR SELECT TO public USING (true);
CREATE POLICY "Public insert imported_price_rows" ON public.imported_price_rows FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public delete imported_price_rows" ON public.imported_price_rows FOR DELETE TO public USING (true);
