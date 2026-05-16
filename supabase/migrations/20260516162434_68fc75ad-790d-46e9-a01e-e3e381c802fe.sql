-- 1. Fix store_settings unique constraint
-- Deduplicate using internal ctid
DELETE FROM public.store_settings a
USING public.store_settings b
WHERE a.user_id = b.user_id 
  AND a.ctid < b.ctid;

-- Add unique constraint
ALTER TABLE public.store_settings ADD CONSTRAINT store_settings_user_id_unique UNIQUE (user_id);

-- 2. Add user_id to equipments if not exists
ALTER TABLE public.equipments ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Associate existing equipments with the first user (for data safety)
UPDATE public.equipments SET user_id = (SELECT id FROM auth.users LIMIT 1) WHERE user_id IS NULL;

-- 3. Clean up and Rebuild RLS Policies (STRICT MODE)
-- Equipments
DROP POLICY IF EXISTS "Public read equipments" ON public.equipments;
DROP POLICY IF EXISTS "Public insert equipments" ON public.equipments;
DROP POLICY IF EXISTS "Public update equipments" ON public.equipments;
DROP POLICY IF EXISTS "Public delete equipments" ON public.equipments;
DROP POLICY IF EXISTS "Equipments are viewable by all authenticated users" ON public.equipments;
DROP POLICY IF EXISTS "Authenticated users can insert equipments" ON public.equipments;
DROP POLICY IF EXISTS "Authenticated users can update equipments" ON public.equipments;
DROP POLICY IF EXISTS "Authenticated users can delete equipments" ON public.equipments;

ALTER TABLE public.equipments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own equipments" ON public.equipments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own equipments" ON public.equipments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own equipments" ON public.equipments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own equipments" ON public.equipments FOR DELETE USING (auth.uid() = user_id);

-- Clients
DROP POLICY IF EXISTS "Public read clients" ON public.clients;
DROP POLICY IF EXISTS "Public insert clients" ON public.clients;
DROP POLICY IF EXISTS "Public update clients" ON public.clients;
DROP POLICY IF EXISTS "Public delete clients" ON public.clients;
DROP POLICY IF EXISTS "Users can view their own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can insert their own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can update their own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can delete their own clients" ON public.clients;

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own clients" ON public.clients FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own clients" ON public.clients FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own clients" ON public.clients FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own clients" ON public.clients FOR DELETE USING (auth.uid() = user_id);

-- Store Settings
DROP POLICY IF EXISTS "Public read store_settings" ON public.store_settings;
DROP POLICY IF EXISTS "Public insert store_settings" ON public.store_settings;
DROP POLICY IF EXISTS "Public update store_settings" ON public.store_settings;
DROP POLICY IF EXISTS "Public delete store_settings" ON public.store_settings;
DROP POLICY IF EXISTS "Users can view their own store settings" ON public.store_settings;
DROP POLICY IF EXISTS "Users can insert their own store settings" ON public.store_settings;
DROP POLICY IF EXISTS "Users can update their own store settings" ON public.store_settings;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own store settings" ON public.store_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own store settings" ON public.store_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own store settings" ON public.store_settings FOR UPDATE USING (auth.uid() = user_id);

-- Imported Price Rows
DROP POLICY IF EXISTS "Public read imported_price_rows" ON public.imported_price_rows;
DROP POLICY IF EXISTS "Public insert imported_price_rows" ON public.imported_price_rows;
DROP POLICY IF EXISTS "Public delete imported_price_rows" ON public.imported_price_rows;
DROP POLICY IF EXISTS "Users can view their own imported prices" ON public.imported_price_rows;
DROP POLICY IF EXISTS "Users can insert their own imported prices" ON public.imported_price_rows;
DROP POLICY IF EXISTS "Users can delete their own imported prices" ON public.imported_price_rows;

ALTER TABLE public.imported_price_rows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own imported prices" ON public.imported_price_rows FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own imported prices" ON public.imported_price_rows FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own imported prices" ON public.imported_price_rows FOR DELETE USING (auth.uid() = user_id);
