import { z } from 'zod';
export const documentTypes = {
  pf: ['rg', 'selfie_doc', 'comprovante_endereco'],
  pj: ['cartao_cnpj', 'contrato_social', 'doc_socio', 'selfie_socio'],
} as const;
const text = z.string().trim().max(255).default('');
export const registrationSchema = z.object({
  person_type: z.enum(['pf', 'pj']), name: z.string().trim().min(2).max(255),
  phone: z.string().transform(v => v.replace(/\D/g, '')).pipe(z.string().min(10).max(13)),
  email: z.union([z.literal(''), z.string().email().max(255)]).default(''),
  cpf: text, rg: text, birth_date: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).default(''),
  legal_name: text, trade_name: text, cnpj: text, state_registration: text,
  contact_person: text, contact_person_cpf: text,
  address_zip: text, address_street: text, address_number: text, address_complement: text,
  address_neighborhood: text, address_city: text, address_state: z.string().max(2).default(''),
  consent: z.literal(true), website: z.literal('').default(''),
}).superRefine((v, ctx) => {
  if (v.person_type === 'pj' && (!v.legal_name || v.cnpj.replace(/\D/g, '').length !== 14))
    ctx.addIssue({ code: 'custom', message: 'Informe razão social e CNPJ com 14 dígitos', path: ['cnpj'] });
  if (v.cpf && v.cpf.replace(/\D/g, '').length !== 11)
    ctx.addIssue({ code: 'custom', message: 'CPF deve conter 11 dígitos', path: ['cpf'] });
});
export function validateDocument(type: string, person: 'pf' | 'pj', size: number, mime: string) {
  return (documentTypes[person] as readonly string[]).includes(type)
    && size > 0 && size <= 5 * 1024 * 1024
    && ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(mime)
    && (!type.startsWith('selfie') || mime.startsWith('image/'));
}
