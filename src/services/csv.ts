/**
 * Parser de CSV para importação de lançamentos — sem dependência externa.
 *
 * Formato esperado (cabeçalho obrigatório):
 *   data;tipo;descricao;categoria;valor
 * ou com vírgula como separador. O valor aceita "1.234,56", "1234.56" e
 * "1234,56". O tipo é "receita" ou "despesa".
 *
 * Linhas inválidas NÃO quebram a importação: são devolvidas em `errors`
 * com o número da linha e o motivo, e as válidas são importadas.
 * Limite: 1.000 linhas por importação (proteção contra abuso).
 */

export interface CsvRow {
  occurredOn: string;
  kind: 'receita' | 'despesa';
  description: string;
  category: string;
  amountCents: number;
}

export interface CsvParseResult {
  rows: CsvRow[];
  errors: Array<{ line: number; reason: string }>;
}

const MAX_ROWS = 1000;

function parseLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseAmount(raw: string): number | null {
  const cleaned = raw.trim().replace(/[R$\s]/g, '');
  if (!cleaned) return null;
  // "1.234,56" (pt-BR) ou "1234.56" (ponto decimal) ou "1234,56".
  let normalized: string;
  if (/^\d{1,3}(\.\d{3})+,\d{2}$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+,\d{1,2}$/.test(cleaned)) {
    normalized = cleaned.replace(',', '.');
  } else if (/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    normalized = cleaned;
  } else {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0 || value > 1_000_000_000) return null;
  return Math.round(value * 100);
}

function parseDate(raw: string): string | null {
  const trimmed = raw.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) {
    const [, y, m, d] = iso;
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (date.getUTCFullYear() === Number(y) && date.getUTCMonth() === Number(m) - 1 && date.getUTCDate() === Number(d)) {
      return trimmed;
    }
    return null;
  }
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (br) {
    const [, d, m, y] = br;
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (date.getUTCFullYear() === Number(y) && date.getUTCMonth() === Number(m) - 1 && date.getUTCDate() === Number(d)) {
      return `${y}-${m}-${d}`;
    }
  }
  return null;
}

export function parseTransactionsCsv(csv: string): CsvParseResult {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  const errors: Array<{ line: number; reason: string }> = [];
  const rows: CsvRow[] = [];
  if (lines.length === 0) {
    return { rows, errors: [{ line: 0, reason: 'CSV vazio.' }] };
  }
  const headerLine = lines[0] as string;
  const delimiter = (headerLine.match(/;/g) ?? []).length >= (headerLine.match(/,/g) ?? []).length ? ';' : ',';
  const header = parseLine(headerLine, delimiter).map((h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const expected = ['data', 'tipo', 'descricao', 'categoria', 'valor'];
  const missing = expected.filter((h) => !header.includes(h));
  if (missing.length > 0) {
    return { rows, errors: [{ line: 1, reason: `Cabeçalho incompleto. Esperado: data, tipo, descricao, categoria, valor. Faltando: ${missing.join(', ')}.` }] };
  }
  const idx = {
    data: header.indexOf('data'),
    tipo: header.indexOf('tipo'),
    descricao: header.indexOf('descricao'),
    categoria: header.indexOf('categoria'),
    valor: header.indexOf('valor'),
  };

  const dataLines = lines.slice(1);
  if (dataLines.length > MAX_ROWS) {
    return { rows, errors: [{ line: 0, reason: `Limite de ${MAX_ROWS} linhas por importação.` }] };
  }

  dataLines.forEach((line, i) => {
    const lineNo = i + 2;
    const fields = parseLine(line, delimiter);
    if (fields.length < 5) {
      errors.push({ line: lineNo, reason: 'Linha com menos de 5 colunas.' });
      return;
    }
    const occurredOn = parseDate(fields[idx.data] ?? '');
    if (!occurredOn) {
      errors.push({ line: lineNo, reason: `Data inválida: "${fields[idx.data] ?? ''}". Use AAAA-MM-DD ou DD/MM/AAAA.` });
      return;
    }
    const kindRaw = (fields[idx.tipo] ?? '').toLowerCase().trim();
    if (kindRaw !== 'receita' && kindRaw !== 'despesa') {
      errors.push({ line: lineNo, reason: `Tipo inválido: "${fields[idx.tipo] ?? ''}". Use receita ou despesa.` });
      return;
    }
    const description = (fields[idx.descricao] ?? '').trim().slice(0, 200);
    if (!description) {
      errors.push({ line: lineNo, reason: 'Descrição vazia.' });
      return;
    }
    const category = (fields[idx.categoria] ?? '').trim().slice(0, 80) || 'Geral';
    const amountCents = parseAmount(fields[idx.valor] ?? '');
    if (amountCents === null) {
      errors.push({ line: lineNo, reason: `Valor inválido: "${fields[idx.valor] ?? ''}".` });
      return;
    }
    rows.push({ occurredOn, kind: kindRaw, description, category, amountCents });
  });

  return { rows, errors };
}
