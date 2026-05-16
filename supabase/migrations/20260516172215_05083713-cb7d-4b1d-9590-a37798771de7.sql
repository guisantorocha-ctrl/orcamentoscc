-- Drop existing policies for equipments
DROP POLICY IF EXISTS "Users can view their own equipments" ON public.equipments;
DROP POLICY IF EXISTS "Users can insert their own equipments" ON public.equipments;
DROP POLICY IF EXISTS "Users can update their own equipments" ON public.equipments;
DROP POLICY IF EXISTS "Users can delete their own equipments" ON public.equipments;

-- Create new shared policies for equipments
CREATE POLICY "All authenticated users can view all equipments"
ON public.equipments
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "All authenticated users can insert equipments"
ON public.equipments
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "All authenticated users can update all equipments"
ON public.equipments
FOR UPDATE
TO authenticated
USING (true);

CREATE POLICY "All authenticated users can delete all equipments"
ON public.equipments
FOR DELETE
TO authenticated
USING (true);

-- Ensure other tables have correct isolation policies (reinforcing)
-- store_settings
DROP POLICY IF EXISTS "Users can view their own store settings" ON public.store_settings;
CREATE POLICY "Users can view their own store settings"
ON public.store_settings
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- clients
DROP POLICY IF EXISTS "Users can view their own clients" ON public.clients;
CREATE POLICY "Users can view their own clients"
ON public.clients
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- imported_price_rows
DROP POLICY IF EXISTS "Users can view their own imported prices" ON public.imported_price_rows;
CREATE POLICY "Users can view their own imported prices"
ON public.imported_price_rows
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);
