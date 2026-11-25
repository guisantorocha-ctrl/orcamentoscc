
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  cnpj text,
  owner_id uuid NOT NULL,
  plan text NOT NULL DEFAULT 'profissional',
  status text NOT NULL DEFAULT 'trial',
  trial_ends_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
  paid_until date,
  payment_notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT org_status_chk CHECK (status IN ('trial','active','past_due','blocked')),
  CONSTRAINT org_plan_chk CHECK (plan IN ('basico','profissional','completo'))
);
CREATE TABLE public.organization_members (
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);
CREATE TABLE public.organization_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email)
);
CREATE TABLE public.platform_admins (user_id uuid PRIMARY KEY);
CREATE TABLE public.platform_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  pix_key text, pix_name text, pix_city text,
  prices jsonb NOT NULL DEFAULT '{"basico":149,"profissional":249,"completo":399}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.platform_settings (id) VALUES (1);

GRANT SELECT ON public.organizations, public.organization_members, public.organization_invites, public.platform_settings TO authenticated;
GRANT SELECT ON public.platform_admins TO authenticated;
GRANT ALL ON public.organizations, public.organization_members, public.organization_invites, public.platform_admins, public.platform_settings TO service_role;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public
AS $$ SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid()) $$;
CREATE OR REPLACE FUNCTION public.my_org_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public
AS $$ SELECT org_id FROM public.organization_members WHERE user_id = auth.uid() $$;
CREATE OR REPLACE FUNCTION public.same_org(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public
AS $$ SELECT EXISTS (SELECT 1 FROM public.organization_members a JOIN public.organization_members b ON a.org_id=b.org_id WHERE a.user_id=auth.uid() AND b.user_id=_uid) $$;
CREATE OR REPLACE FUNCTION public.is_org_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public
AS $$ SELECT public.has_role(auth.uid(),'admin') AND public.my_org_id() IS NOT NULL $$;

CREATE POLICY org_read ON public.organizations FOR SELECT TO authenticated USING (id = public.my_org_id() OR public.is_platform_admin());
CREATE POLICY members_read ON public.organization_members FOR SELECT TO authenticated USING (org_id = public.my_org_id() OR public.is_platform_admin());
CREATE POLICY invites_read ON public.organization_invites FOR SELECT TO authenticated USING (org_id = public.my_org_id() OR public.is_platform_admin());
CREATE POLICY padmin_read ON public.platform_admins FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY psettings_read ON public.platform_settings FOR SELECT TO authenticated USING (true);

-- RPCs
CREATE OR REPLACE FUNCTION public.update_my_org(_name text, _cnpj text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM organization_members WHERE user_id=auth.uid() AND role='owner') THEN RAISE EXCEPTION 'Apenas o dono da empresa'; END IF;
  UPDATE organizations SET name=coalesce(nullif(trim(_name),''),name), cnpj=nullif(trim(_cnpj),'') WHERE id=my_org_id();
END $$;
CREATE OR REPLACE FUNCTION public.notify_org_payment(_plan text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF _plan NOT IN ('basico','profissional','completo') THEN RAISE EXCEPTION 'Plano inválido'; END IF;
  UPDATE organizations SET payment_notified_at=now(), plan=_plan WHERE id=my_org_id();
END $$;
CREATE OR REPLACE FUNCTION public.invite_member(_email text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM organization_members WHERE user_id=auth.uid() AND role='owner') THEN RAISE EXCEPTION 'Apenas o dono da empresa'; END IF;
  IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email)=lower(trim(_email))) THEN RAISE EXCEPTION 'Este e-mail já tem cadastro no sistema'; END IF;
  INSERT INTO organization_invites(org_id,email) VALUES (my_org_id(), lower(trim(_email)))
  ON CONFLICT (email) DO UPDATE SET org_id=excluded.org_id;
END $$;
CREATE OR REPLACE FUNCTION public.cancel_invite(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM organization_members WHERE user_id=auth.uid() AND role='owner') THEN RAISE EXCEPTION 'Apenas o dono da empresa'; END IF;
  DELETE FROM organization_invites WHERE id=_id AND org_id=my_org_id();
END $$;
CREATE OR REPLACE FUNCTION public.platform_update_org(_org uuid, _status text, _paid_until date, _trial_ends_at timestamptz, _plan text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT is_platform_admin() THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  UPDATE organizations SET status=coalesce(_status,status), paid_until=coalesce(_paid_until,paid_until),
    trial_ends_at=coalesce(_trial_ends_at,trial_ends_at), plan=coalesce(_plan,plan),
    payment_notified_at=CASE WHEN _status='active' THEN NULL ELSE payment_notified_at END
  WHERE id=_org;
END $$;
CREATE OR REPLACE FUNCTION public.platform_update_settings(_pix_key text, _pix_name text, _pix_city text, _prices jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT is_platform_admin() THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  UPDATE platform_settings SET pix_key=_pix_key, pix_name=_pix_name, pix_city=_pix_city, prices=coalesce(_prices,prices), updated_at=now() WHERE id=1;
END $$;

-- Signup: join invited org or create own org with full roles
CREATE OR REPLACE FUNCTION public.handle_new_user_org() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE inv record; oid uuid;
BEGIN
  SELECT * INTO inv FROM organization_invites WHERE email=lower(NEW.email);
  IF FOUND THEN
    INSERT INTO organization_members(org_id,user_id,role) VALUES (inv.org_id,NEW.id,'member');
    INSERT INTO user_roles(user_id,role) VALUES (NEW.id,'vendedor') ON CONFLICT DO NOTHING;
    DELETE FROM organization_invites WHERE id=inv.id;
  ELSE
    INSERT INTO organizations(name,owner_id) VALUES (coalesce(nullif(NEW.raw_user_meta_data->>'company_name',''),'Minha Locadora'),NEW.id) RETURNING id INTO oid;
    INSERT INTO organization_members(org_id,user_id,role) VALUES (oid,NEW.id,'owner');
    INSERT INTO user_roles(user_id,role) VALUES (NEW.id,'admin'),(NEW.id,'vendedor'),(NEW.id,'financeiro'),(NEW.id,'operacional') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created_org AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_org();

-- Admin user functions scoped to org
CREATE OR REPLACE FUNCTION public.admin_list_users()
 RETURNS TABLE(id uuid, email text, created_at timestamp with time zone, roles text[])
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Acesso negado: apenas administradores.'; END IF;
  RETURN QUERY SELECT u.id, u.email::text, u.created_at,
    COALESCE((SELECT array_agg(ur.role::text ORDER BY ur.role::text) FROM public.user_roles ur WHERE ur.user_id = u.id), ARRAY[]::text[])
  FROM auth.users u WHERE public.same_org(u.id) ORDER BY u.created_at DESC;
END; $function$;
CREATE OR REPLACE FUNCTION public.admin_set_user_role(_user_id uuid, _role app_role, _grant boolean)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') OR NOT public.same_org(_user_id) THEN RAISE EXCEPTION 'Acesso negado: apenas administradores.'; END IF;
  IF _grant THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role) ON CONFLICT DO NOTHING;
  ELSE
    IF _role = 'admin' AND _user_id = auth.uid() THEN RAISE EXCEPTION 'Não é possível remover o seu próprio acesso de administrador.'; END IF;
    DELETE FROM public.user_roles WHERE user_id = _user_id AND role = _role;
  END IF;
END; $function$;

-- Tenant-scoped equipment and admin overrides
DROP POLICY "All authenticated users can view all equipments" ON public.equipments;
DROP POLICY "All authenticated users can insert equipments" ON public.equipments;
DROP POLICY "All authenticated users can update all equipments" ON public.equipments;
DROP POLICY "All authenticated users can delete all equipments" ON public.equipments;
CREATE POLICY equipments_org ON public.equipments FOR ALL TO authenticated
  USING (public.same_org(user_id)) WITH CHECK (public.same_org(user_id));

DROP POLICY "Users manage leads of their unit or all if admin" ON public.crm_leads;
CREATE POLICY crm_leads_org ON public.crm_leads FOR ALL TO authenticated
  USING (user_id = auth.uid() OR (public.has_role(auth.uid(),'admin') AND public.same_org(user_id)))
  WITH CHECK (user_id = auth.uid() OR (public.has_role(auth.uid(),'admin') AND public.same_org(user_id)));
DROP POLICY "Users manage interactions of their leads or all if admin" ON public.crm_interactions;
CREATE POLICY crm_interactions_org ON public.crm_interactions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = lead_id AND (l.user_id = auth.uid() OR (public.has_role(auth.uid(),'admin') AND public.same_org(l.user_id)))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = lead_id AND (l.user_id = auth.uid() OR (public.has_role(auth.uid(),'admin') AND public.same_org(l.user_id)))));
DROP POLICY "own maintenance" ON public.equipment_maintenance;
CREATE POLICY maintenance_org ON public.equipment_maintenance FOR ALL TO authenticated
  USING (user_id = auth.uid() OR (public.has_role(auth.uid(),'admin') AND public.same_org(user_id)))
  WITH CHECK (user_id = auth.uid() OR (public.has_role(auth.uid(),'admin') AND public.same_org(user_id)));

-- Backfill current users into first org
DO $$ DECLARE oid uuid; BEGIN
  INSERT INTO public.organizations(name, owner_id, status, trial_ends_at, paid_until)
  VALUES ('Casa do Construtor', 'f3010730-eb85-4aac-906d-6501de932d72', 'active', now(), '2099-12-31') RETURNING id INTO oid;
  INSERT INTO public.organization_members(org_id,user_id,role) SELECT oid, u.id, CASE WHEN u.id='f3010730-eb85-4aac-906d-6501de932d72' THEN 'owner' ELSE 'member' END FROM auth.users u;
  INSERT INTO public.platform_admins(user_id) VALUES ('f3010730-eb85-4aac-906d-6501de932d72');
END $$;
