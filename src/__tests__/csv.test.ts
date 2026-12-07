import { describe, expect, it } from 'vitest';
import { parseTransactionsCsv } from '../services/csv.js';

describe('parseTransactionsCsv', () => {
  it('parseia CSV com ponto e vírgula e decimal com vírgula', () => {
    const csv = [
      'data;tipo;descricao;categoria;valor',
      '2026-12-05;receita;Venda de bolos;Vendas;1.234,56',
      '2026-12-06;despesa;Ingredientes;Insumos;450,00',
    ].join('\n');
    const result = parseTransactionsCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({
      occurredOn: '2026-12-05',
      kind: 'receita',
      description: 'Venda de bolos',
      category: 'Vendas',
      amountCents: 123456,
    });
    expect(result.rows[1]?.amountCents).toBe(45000);
  });

  it('parseia CSV com vírgula e data brasileira DD/MM/AAAA', () => {
    const csv = [
      'data,tipo,descricao,categoria,valor',
      '05/12/2026,receita,Encomenda,Vendas,800.00',
    ].join('\n');
    const result = parseTransactionsCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.rows[0]?.occurredOn).toBe('2026-12-05');
    expect(result.rows[0]?.amountCents).toBe(80000);
  });

  it('linhas inválidas não quebram a importação: vão para errors', () => {
    const csv = [
      'data;tipo;descricao;categoria;valor',
      '2026-12-05;receita;Venda ok;Vendas;100,00',
      '30/02/2026;receita;Data impossível;Vendas;100,00',
      '2026-12-06;gasto;Tipo errado;Vendas;100,00',
      '2026-12-06;despesa;Valor ruim;Insumos;abc',
      '2026-12-07;despesa;Ok também;Insumos;50,00',
    ].join('\n');
    const result = parseTransactionsCsv(csv);
    expect(result.rows).toHaveLength(2);
    expect(result.errors).toHaveLength(3);
    expect(result.errors.map((e) => e.line)).toEqual([3, 4, 5]);
  });

  it('cabeçalho incompleto é recusado com motivo claro', () => {
    const result = parseTransactionsCsv('data;tipo;valor\n2026-12-05;receita;100');
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0]?.reason).toMatch(/Cabeçalho incompleto/);
  });

  it('CSV vazio é recusado', () => {
    const result = parseTransactionsCsv('');
    expect(result.rows).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
  });

  it('campo com aspas e ponto e vírgula dentro é respeitado', () => {
    const csv = [
      'data;tipo;descricao;categoria;valor',
      '2026-12-05;receita;"Bolo; festa grande";Vendas;300,00',
    ].join('\n');
    const result = parseTransactionsCsv(csv);
    expect(result.errors).toHaveLength(0);
    expect(result.rows[0]?.description).toBe('Bolo; festa grande');
  });

  it('mais de 1000 linhas é recusado', () => {
    const lines = ['data;tipo;descricao;categoria;valor'];
    for (let i = 0; i < 1001; i++) lines.push('2026-12-05;receita;Venda;Vendas;10,00');
    const result = parseTransactionsCsv(lines.join('\n'));
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0]?.reason).toMatch(/1000/);
  });
});
