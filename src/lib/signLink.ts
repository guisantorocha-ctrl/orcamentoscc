export { SIGN_LINK_DAYS, linkState, isValidCpfCnpj } from '../../supabase/functions/_shared/signRules';
export type { LinkState } from '../../supabase/functions/_shared/signRules';

export const signUrl = (token: string) => `${window.location.origin}/assinar/${token}`;
