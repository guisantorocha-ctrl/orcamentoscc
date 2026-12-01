import { describe, it, expect } from 'vitest';
import { registrationSchema, documentTypes, validateDocument } from '../../supabase/functions/client-register/validation';
const pf = { person_type: 'pf', name: 'Cliente Teste', phone: '41999999999', consent: true };
describe('cadastro digital', () => {
  it('permite PF sem anexos', () => expect(registrationSchema.safeParse(pf).success).toBe(true));
  it('permite PJ sem anexos', () => expect(registrationSchema.safeParse({ ...pf, person_type: 'pj', legal_name: 'Empresa Teste', cnpj: '11222333000181' }).success).toBe(true));
  it('exige consentimento', () => expect(registrationSchema.safeParse({ ...pf, consent: false }).success).toBe(false));
  it('oferece os três documentos PF', () => expect(documentTypes.pf).toEqual(['rg','selfie_doc','comprovante_endereco']));
  it('oferece os quatro documentos PJ', () => expect(documentTypes.pj).toEqual(['cartao_cnpj','contrato_social','doc_socio','selfie_socio']));
  it('não mistura documentos PF e PJ', () => expect(validateDocument('cartao_cnpj','pf',100,'application/pdf')).toBe(false));
  it('permite fotos de selfie mas não PDF', () => { expect(validateDocument('selfie_socio','pj',100,'image/jpeg')).toBe(true); expect(validateDocument('selfie_socio','pj',100,'application/pdf')).toBe(false); });
  it('rejeita arquivo maior que 5 MB', () => expect(validateDocument('rg','pf',5*1024*1024+1,'image/jpeg')).toBe(false));
});
