import { z } from 'zod';

/** Data real no formato YYYY-MM-DD (rejeita 2026-02-30, 2026-13-01 etc.). */
export const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (use AAAA-MM-DD)').refine((value) => {
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  return date.getUTCFullYear() === y && date.getUTCMonth() === (m ?? 1) - 1 && date.getUTCDate() === d;
}, 'Data inexistente no calendário.');

export const competenciaSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Competência inválida (use AAAA-MM).');

const moneyCents = z.number().int('Valor deve ser inteiro (em centavos).').min(1, 'Valor deve ser maior que zero.').max(100_000_000_000, 'Valor acima do limite.');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nome muito curto.').max(120, 'Nome muito longo.'),
  email: z.string().trim().toLowerCase().email('E-mail inválido.').max(254),
  password: z.string().min(12, 'A senha precisa de ao menos 12 caracteres.').max(128, 'Senha muito longa.'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido.').max(254),
  password: z.string().min(1, 'Informe a senha.').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual.').max(128),
  newPassword: z.string().min(12, 'A nova senha precisa de ao menos 12 caracteres.').max(128),
});

const cnpjDigits = z.string().trim().regex(/^\d{14}$/, 'CNPJ deve ter 14 dígitos, só números.').optional().nullable();

export const profileSchema = z.object({
  businessName: z.string().trim().min(1, 'Informe o nome do negócio.').max(160),
  cnpj: cnpjDigits,
  activityType: z.enum(['comercio', 'servicos', 'misto', 'caminhoneiro']),
  dasValueCents: z.number().int().min(100, 'Valor do DAS inválido.').max(100_000, 'Valor do DAS acima do limite.'),
  simplesCeilingCents: z.number().int().min(1_000_00, 'Teto inválido.').max(1_000_000_00, 'Teto acima do limite.'),
  openedOn: dateOnlySchema.optional().nullable(),
});

export const transactionSchema = z.object({
  kind: z.enum(['receita', 'despesa']),
  description: z.string().trim().min(1, 'Informe a descrição.').max(200),
  category: z.string().trim().min(1, 'Informe a categoria.').max(80),
  amountCents: moneyCents,
  occurredOn: dateOnlySchema,
});

export const transactionQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  kind: z.enum(['receita', 'despesa']).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).max(100000).optional(),
});

export const csvImportSchema = z.object({
  csv: z.string().min(1, 'Envie o conteúdo do CSV.').max(200_000, 'CSV acima de 200 KB.'),
});

export const dasGenerateSchema = z.object({
  year: z.number().int().min(2000).max(2100),
});

export const dasPaySchema = z.object({
  paidOn: dateOnlySchema,
});

export const debtSchema = z.object({
  origin: z.string().trim().min(1, 'Informe a origem.').max(80),
  description: z.string().trim().min(1, 'Informe a descrição.').max(200),
  amountCents: moneyCents,
  dueOn: dateOnlySchema,
  status: z.enum(['aberta', 'parcelada', 'quitada', 'vencida']),
});

export const checklistSchema = z.object({
  itemKey: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(200),
  done: z.boolean(),
});

export const healthQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

export const idParamSchema = z.object({
  id: z.string().trim().min(1).max(64),
});
