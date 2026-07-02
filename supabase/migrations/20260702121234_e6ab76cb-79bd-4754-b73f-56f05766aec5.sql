
-- Enums
DO $$ BEGIN
  CREATE TYPE public.invoice_status AS ENUM ('pendente','pago','vencido','cancelado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_method AS ENUM ('pix','boleto','dinheiro','cartao','transferencia','outro');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Invoices
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  quote_id UUID REFERENCES public.quotes(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_snapshot JSONB,
  description TEXT,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  due_date DATE,
  paid_at TIMESTAMPTZ,
  payment_method public.payment_method,
  status public.invoice_status NOT NULL DEFAULT 'pendente',
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth users manage invoices"
  ON public.invoices FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_invoices_status ON public.invoices(status);
CREATE INDEX idx_invoices_contract ON public.invoices(contract_id);
CREATE INDEX idx_invoices_due_date ON public.invoices(due_date);

-- Damage charges
CREATE TABLE public.damage_charges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id UUID REFERENCES public.returns(id) ON DELETE CASCADE,
  return_item_id UUID REFERENCES public.return_items(id) ON DELETE CASCADE,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  equipment_id UUID REFERENCES public.equipments(id) ON DELETE SET NULL,
  description TEXT,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.damage_charges TO authenticated;
GRANT ALL ON public.damage_charges TO service_role;

ALTER TABLE public.damage_charges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth users manage damage charges"
  ON public.damage_charges FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE TRIGGER trg_damage_charges_updated_at
  BEFORE UPDATE ON public.damage_charges
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_damage_charges_return ON public.damage_charges(return_id);
CREATE INDEX idx_damage_charges_invoice ON public.damage_charges(invoice_id);

-- Auto-mark overdue helper (used from client on load)
CREATE OR REPLACE FUNCTION public.mark_overdue_invoices()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.invoices
    SET status = 'vencido'
    WHERE status = 'pendente'
      AND due_date IS NOT NULL
      AND due_date < CURRENT_DATE;
$$;

GRANT EXECUTE ON FUNCTION public.mark_overdue_invoices() TO authenticated;
