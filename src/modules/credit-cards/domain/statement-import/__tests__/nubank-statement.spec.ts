import { describe, expect, it } from 'vitest';
import { parseNubankStatement } from '../nubank-statement';

// Rows from a statement due 2027-01-10 on a card that closes on day 3.
const STATEMENT = [
  'date,title,amount',
  '2026-12-10,Sesi Farmacia Fm,"18,99"',
  '2026-12-10,Ebn*Tiktok Sh - Parcela 1/2,"71,27"',
  '2026-12-09,Pagamento recebido,"- 33,34"',
  '2026-12-08,Shein *58.959.506 Fel - Parcela 1/2,"84,89"',
  '2026-12-04,Desconto Antecipação ,"- 9,57"',
  '2026-12-04,IOF de compra internacional,"4,00"',
  '2026-12-04,Leonardotorquato - Parcela 4/10,"168,00"',
  '2026-12-03,Pagamento recebido,"- 1.327,69"',
  '2026-12-03,Leonardotorquato - Parcela 3/10,"168,00"',
  '2026-12-03,Bpg Cacaushow - Parcela 2/2,"91,22"',
].join('\n');

describe('parseNubankStatement', () => {
  it('imports only installment rows as whole purchases dated on their first installment', () => {
    expect(parseNubankStatement(STATEMENT)).toEqual({
      purchases: [
        {
          description: 'Ebn*Tiktok Sh',
          amount: '142.54',
          purchaseDate: '2026-12-10',
          installmentCount: 2,
        },
        {
          description: 'Shein *58.959.506 Fel',
          amount: '169.78',
          purchaseDate: '2026-12-08',
          installmentCount: 2,
        },
        {
          description: 'Leonardotorquato',
          amount: '1680.00',
          purchaseDate: '2026-09-04',
          installmentCount: 10,
        },
        {
          description: 'Leonardotorquato',
          amount: '1680.00',
          purchaseDate: '2026-10-03',
          installmentCount: 10,
        },
        {
          description: 'Bpg Cacaushow',
          amount: '182.44',
          purchaseDate: '2026-11-03',
          installmentCount: 2,
        },
      ],
      skippedRows: 5,
    });
  });

  it('reads thousands separators, missing decimals, CRLF, a BOM, and quoted titles', () => {
    const statement = [
      '\uFEFFdate,title,amount',
      '2026-12-05,"Loja, Centro - PARCELA 1/3","1.327,69"',
      '2026-12-05,Curso - parcela 2/12,"50"',
      '',
    ].join('\r\n');

    expect(parseNubankStatement(statement)?.purchases).toEqual([
      {
        description: 'Loja, Centro',
        amount: '3983.07',
        purchaseDate: '2026-12-05',
        installmentCount: 3,
      },
      {
        description: 'Curso',
        amount: '600.00',
        purchaseDate: '2026-11-05',
        installmentCount: 12,
      },
    ]);
  });

  it('clamps the purchase date to the end of a shorter month', () => {
    const statement = [
      'date,title,amount',
      '2026-03-31,Mercado - Parcela 2/2,"10,00"',
      '2026-05-31,Livraria - Parcela 4/6,"10,00"',
    ].join('\n');

    expect(
      parseNubankStatement(statement)?.purchases.map(
        ({ purchaseDate }) => purchaseDate,
      ),
    ).toEqual(['2026-02-28', '2026-02-28']);
  });

  it('skips negative, zero, malformed, and impossible installment rows', () => {
    const statement = [
      'date,title,amount',
      '2026-12-05,Estorno - Parcela 1/2,"- 10,00"',
      '2026-12-05,Brinde - Parcela 1/2,"0,00"',
      '2026-12-05,Loja - Parcela 3/2,"10,00"',
      '2026-12-05,Loja - Parcela 0/2,"10,00"',
      '2026-13-05,Loja - Parcela 1/2,"10,00"',
      '2026-12-05,Loja - Parcela 1/2,"10.00"',
      '2026-12-05,Loja Parcela 1/2,"10,00"',
      '2026-12-05,Loja - Parcela 1/2 extra,"10,00"',
    ].join('\n');

    expect(parseNubankStatement(statement)).toEqual({
      purchases: [],
      skippedRows: 8,
    });
  });

  it('rejects a file without the Nubank header', () => {
    expect(parseNubankStatement('')).toBeUndefined();
    expect(
      parseNubankStatement('Data,Descrição,Valor\n2026-12-05,Loja,"10,00"'),
    ).toBeUndefined();
  });
});
