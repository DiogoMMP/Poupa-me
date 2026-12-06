import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import TransacaoService from '../TransacaoService.js';
import { Transacao } from '../../../domain/Transacao/Entities/Transacao.js';
import { Categoria } from '../../../domain/Categoria/Entities/Categoria.js';
import { PapelCategoria } from '../../../domain/Categoria/ValueObjects/PapelCategoria.js';
import { Conta } from '../../../domain/Conta/Entities/Conta.js';
import { Nome } from '../../../domain/Shared/ValueObjects/Nome.js';
import { Icon } from '../../../domain/Shared/ValueObjects/Icon.js';
import { Dinheiro } from '../../../domain/Shared/ValueObjects/Dinheiro.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';
import type ITransacaoRepo from '../../../repos/Transacao/IRepos/ITransacaoRepo.js';
import type ICategoriaRepo from '../../../repos/Categoria/ICategoriaRepo.js';
import type IContaRepo from '../../../repos/Conta/IContaRepo.js';
import type ICartaoCreditoRepo from '../../../repos/CartaoCredito/ICartaoCreditoRepo.js';
import type IUserRepo from '../../../repos/User/IUserRepo.js';
import type ITransacaoDespesasRecorrentesService from '../IServices/ITransacaoDespesasRecorrentesService.js';
import type { ITransacaoInputDTO } from '../../../dto/ITransacaoDTO.js';

function categoria(id: string, nome: string, papel?: string): Categoria {
  return Categoria.create({
    nome: Nome.create(nome).getValue(),
    icon: Icon.create('🛒').getValue(),
    papel: papel ? PapelCategoria.create(papel).getValue() : undefined
  }, new UniqueEntityID(id)).getValue();
}

const ESCOLHIDA = categoria('CAT00000000001', 'Supermercado');
const SUGERIDA = categoria('CAT00000000002', 'Restaurantes');
const COM_PAPEL = categoria('CAT00000000003', 'Pagamento de cartão', 'PagamentoCartao');

function conta(): Conta {
  return Conta.create({
    userId: new UniqueEntityID('USR00000000001'),
    nome: Nome.create('Conta').getValue(),
    icon: Icon.create('💰').getValue(),
    saldo: Dinheiro.create(100, 'EUR').getValue()
  }, new UniqueEntityID('CNT00000000001')).getValue();
}

function input(sugestao: Record<string, unknown>): ITransacaoInputDTO {
  return {
    data: { dia: 1, mes: 1, ano: 2026 },
    descricao: 'Continente',
    valor: { valor: 20, moeda: 'EUR' },
    categoriaId: ESCOLHIDA.id.toString(),
    contaId: 'CNT00000000001',
    userId: 'USR00000000001',
    ...sugestao
  } as unknown as ITransacaoInputDTO;
}

describe('TransacaoService — sugestão gravada na criação (F0009)', () => {
  const transacaoRepo = { save: jest.fn<(t: Transacao) => Promise<Transacao>>(async t => t) };
  const categoriaRepo = { findActiveById: jest.fn<(id: string) => Promise<Categoria | null>>() };
  const contaRepo = {
    findActiveById: jest.fn<(id: string) => Promise<Conta | null>>(async () => conta()),
    update: jest.fn(async () => undefined)
  };
  const logger = { error: jest.fn(), info: jest.fn() };

  const service = new TransacaoService(
    transacaoRepo as unknown as ITransacaoRepo,
    categoriaRepo as unknown as ICategoriaRepo,
    contaRepo as unknown as IContaRepo,
    {} as unknown as ICartaoCreditoRepo,
    {} as unknown as ITransacaoDespesasRecorrentesService,
    { findByDomainId: jest.fn(async () => null) } as unknown as IUserRepo,
    logger,
    { executar: (trabalho: () => Promise<unknown>) => trabalho() } as never
  );

  beforeEach(() => {
    transacaoRepo.save.mockImplementation(async t => t);
    contaRepo.findActiveById.mockImplementation(async () => conta());
    categoriaRepo.findActiveById.mockImplementation(async id => {
      if (id === ESCOLHIDA.id.toString()) return ESCOLHIDA;
      if (id === SUGERIDA.id.toString()) return SUGERIDA;
      if (id === COM_PAPEL.id.toString()) return COM_PAPEL;
      if (id === 'ERRO') throw new Error('BD em baixo');
      return null;
    });
  });

  function gravada(): Transacao {
    const transacao = transacaoRepo.save.mock.calls[0]?.[0];
    if (!transacao) throw new Error('A transação não foi gravada');
    return transacao;
  }

  it('uma saída com sugestão válida grava a categoria sugerida e a origem', async () => {
    const result = await service.createSaida(input({ categoriaSugeridaId: SUGERIDA.id.toString(), origemSugestao: 'semelhante' }));

    expect(result.isSuccess).toBe(true);
    expect(gravada().categoriaSugerida?.id.toString()).toBe(SUGERIDA.id.toString());
    expect(gravada().origemSugestao?.value).toBe('semelhante');
    expect(gravada().categoria.id.toString()).toBe(ESCOLHIDA.id.toString());
  });

  it('uma entrada com sugestão válida também a grava', async () => {
    const result = await service.createEntrada(input({ categoriaSugeridaId: SUGERIDA.id.toString(), origemSugestao: 'llm' }));

    expect(result.isSuccess).toBe(true);
    expect(gravada().origemSugestao?.value).toBe('llm');
  });

  it.each([
    ['sem sugestão', {}],
    ['só a categoria sugerida', { categoriaSugeridaId: SUGERIDA.id.toString() }],
    ['só a origem', { origemSugestao: 'llm' }],
    ['origem inválida', { categoriaSugeridaId: SUGERIDA.id.toString(), origemSugestao: 'modelo' }],
    ['categoria sugerida inexistente', { categoriaSugeridaId: 'CAT99999999999', origemSugestao: 'llm' }],
    ['categoria sugerida com papel', { categoriaSugeridaId: COM_PAPEL.id.toString(), origemSugestao: 'llm' }],
    ['categoria sugerida que não é texto', { categoriaSugeridaId: { $ne: null }, origemSugestao: 'llm' }],
    ['erro ao ler a categoria sugerida', { categoriaSugeridaId: 'ERRO', origemSugestao: 'llm' }]
  ])('%s: a saída é criada sem sugestão', async (_caso, sugestao) => {
    const result = await service.createSaida(input(sugestao));

    expect(result.isSuccess).toBe(true);
    expect(gravada().categoriaSugerida).toBeUndefined();
    expect(gravada().origemSugestao).toBeUndefined();
  });

  it('os valores do cliente vão para o log sem quebras de linha', async () => {
    await service.createSaida(input({ categoriaSugeridaId: SUGERIDA.id.toString(), origemSugestao: 'x\n[error] falso' }));

    const valores = logger.info.mock.calls.flat().filter((v): v is string => typeof v === 'string');
    expect(valores.some(v => v.includes('\n'))).toBe(false);
  });
});
