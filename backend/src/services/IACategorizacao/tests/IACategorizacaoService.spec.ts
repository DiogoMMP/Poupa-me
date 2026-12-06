import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import config from '../../../config/index.js';
import AICategorizationService, { nomeDoMovimento, agregarMetricas, inicioDasMetricas, interpretarRespostaLlm } from '../IACategorizacaoService.js';
import type { Result } from '../../../core/logic/Result.js';
import type { ISugestaoCategoriaDTO } from '../../../dto/ISugestaoCategoriaDTO.js';
import type ILlmClient from '../../../infra/llm/ILlmClient.js';
import { Categoria } from '../../../domain/Categoria/Entities/Categoria.js';
import { PapelCategoria } from '../../../domain/Categoria/ValueObjects/PapelCategoria.js';
import { Nome } from '../../../domain/Shared/ValueObjects/Nome.js';
import { Icon } from '../../../domain/Shared/ValueObjects/Icon.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';
import type ICategoriaRepo from '../../../repos/Categoria/ICategoriaRepo.js';
import type IGrupoCategoriaRepo from '../../../repos/GrupoCategoria/IGrupoCategoriaRepo.js';
import type ITransacaoRepo from '../../../repos/Transacao/IRepos/ITransacaoRepo.js';
import type { IHistoricoDescricao, IMetricaSugestaoLinha } from '../../../repos/Transacao/IRepos/ITransacaoRepo.js';

const USER = 'USR00000000001';

function categoria(id: string, nome: string, grupoId?: string, papel?: string): Categoria {
  return Categoria.create(
    {
      nome: Nome.create(nome).getValue(),
      icon: Icon.create('🛒').getValue(),
      grupoId: grupoId ? new UniqueEntityID(grupoId) : undefined,
      papel: papel ? PapelCategoria.create(papel).getValue() : undefined
    },
    new UniqueEntityID(id)
  ).getValue();
}

// Supermercado and Restaurantes: Saída group; Salário: Entrada group; Diversos: Ambos; Presentes: no group
const SUPERMERCADO = categoria('CAT00000000001', 'Supermercado', 'GCT00000000001');
const RESTAURANTES = categoria('CAT00000000002', 'Restaurantes', 'GCT00000000001');
const SALARIO = categoria('CAT00000000003', 'Salário', 'GCT00000000002');
const DIVERSOS = categoria('CAT00000000004', 'Diversos', 'GCT00000000003');
const PRESENTES = categoria('CAT00000000005', 'Presentes');
const OUTROS = categoria('CAT00000000006', 'Outros');
const SEM_CATEGORIA = categoria('CAT00000000007', 'Sem Categoria');
const PAGAMENTO_CARTAO = categoria('CAT00000000008', 'Pagamento de cartão', 'GCT00000000001', 'PagamentoCartao');

const GRUPOS = [
  { id: new UniqueEntityID('GCT00000000001'), tipo: { value: 'Saída' } },
  { id: new UniqueEntityID('GCT00000000002'), tipo: { value: 'Entrada' } },
  { id: new UniqueEntityID('GCT00000000003'), tipo: { value: 'Ambos' } }
];

function linha(descricao: string, cat: Categoria, total: number, ultima = '2026-01-01'): IHistoricoDescricao {
  return { descricao, categoriaDomainId: cat.id.toString(), total, ultima: new Date(ultima) };
}

/** The suggestion of a successful result; fails the test when there is none. */
function sugestaoDe(result: Result<ISugestaoCategoriaDTO | null>): ISugestaoCategoriaDTO {
  const sugestao = result.getValue();
  if (!sugestao) throw new Error('Esperava uma sugestão, veio null');
  return sugestao;
}

/** Replaces the LLM call, so no test reaches the network. */
class ServicoTeste extends AICategorizationService {
  public llm = jest.fn<(description: string, labels: string[]) => Promise<string | undefined>>();
  public tiposPedidos: Array<'Entrada' | 'Saída' | undefined> = [];
  public ultimosPedidos: string[][] = [];

  protected override pedirAoLlm(description: string, labels: string[], tipo?: 'Entrada' | 'Saída', ultimoRecurso: string[] = []): Promise<string | undefined> {
    this.tiposPedidos.push(tipo);
    this.ultimosPedidos.push(ultimoRecurso);
    return this.llm(description, labels);
  }
}

describe('nomeDoMovimento (prompt do LLM)', () => {
  it('Entrada é receita, Saída é despesa, sem tipo é transação', () => {
    expect(nomeDoMovimento('Entrada')).toBe('receita');
    expect(nomeDoMovimento('Saída')).toBe('despesa');
    expect(nomeDoMovimento()).toBe('transação');
  });
});

describe('AICategorizationService.suggestCategory — camadas (F0009)', () => {
  let historico: IHistoricoDescricao[];

  function criarServico(comLlm = true) {
    config.ai.categoriasUltimoRecurso = ['Outros', 'Sem Categoria'];
    config.ai.limiarSemelhanca = 0.6;

    const categoriaRepo = {
      findAll: jest.fn(async () => [SUPERMERCADO, RESTAURANTES, SALARIO, DIVERSOS, PRESENTES, OUTROS, SEM_CATEGORIA, PAGAMENTO_CARTAO])
    };
    const grupoCategoriaRepo = { findAll: jest.fn(async () => GRUPOS) };
    const transacaoRepo = {
      findHistoricoDescricoes: jest.fn<(userDomainId: string) => Promise<IHistoricoDescricao[]>>(async () => historico)
    };
    const logger = { error: jest.fn(), info: jest.fn() };
    // pedirAoLlm is replaced in ServicoTeste, so completar is only reached by the real service
    const llmClient = { disponivel: comLlm, completar: jest.fn<ILlmClient['completar']>().mockResolvedValue(null) };

    const service = new ServicoTeste(
      categoriaRepo as unknown as ICategoriaRepo,
      grupoCategoriaRepo as unknown as IGrupoCategoriaRepo,
      transacaoRepo as unknown as ITransacaoRepo,
      llmClient,
      logger
    );
    return { service, categoriaRepo, grupoCategoriaRepo, transacaoRepo, logger, llmClient };
  }

  beforeEach(() => {
    historico = [];
  });

  it('o histórico ganha: mesma descrição normalizada, categoria mais usada', async () => {
    historico = [
      linha('CONTINENTE 123', SUPERMERCADO, 3),
      linha('Continente', RESTAURANTES, 2),
      linha('Pingo Doce', RESTAURANTES, 10)
    ];
    const { service, transacaoRepo } = criarServico();

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.isSuccess).toBe(true);
    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'historico' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
    expect(transacaoRepo.findHistoricoDescricoes).toHaveBeenCalledWith(USER);
    expect(service.llm).not.toHaveBeenCalled();
  });

  it('no histórico, um empate é ganho pela categoria usada mais recentemente', async () => {
    historico = [
      linha('Continente', SUPERMERCADO, 2, '2025-06-01'),
      linha('Continente', RESTAURANTES, 2, '2026-03-01')
    ];
    const { service } = criarServico();

    const result = await service.suggestCategory('continente', USER, 'Saída');

    expect(sugestaoDe(result).categoria.id).toBe(RESTAURANTES.id.toString());
  });

  it('se nenhuma camada responder, não há sugestão (ok com null)', async () => {
    const { service } = criarServico();
    service.llm.mockRejectedValue(new Error('HF em baixo'));

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.isSuccess).toBe(true);
    expect(result.getValue()).toBeNull();
  });

  it('sem LLM_API_KEY, o LLM não é chamado e, sem histórico, não há sugestão (F0011)', async () => {
    const { service, logger } = criarServico(false);
    service.llm.mockResolvedValue('Supermercado');

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.isSuccess).toBe(true);
    expect(result.getValue()).toBeNull();
    expect(service.llm).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('o tipo filtra as candidatas: grupo do tipo, Ambos ou sem grupo', async () => {
    const { service } = criarServico();
    service.llm.mockResolvedValue('Salário');

    await service.suggestCategory('Ordenado', USER, 'Entrada');

    expect(service.llm).toHaveBeenCalledWith('Ordenado', ['Salário', 'Diversos', 'Presentes', 'Outros', 'Sem Categoria']);
    expect(service.tiposPedidos).toEqual(['Entrada']);
  });

  it('sem tipo, todas as categorias sem papel são candidatas', async () => {
    const { service } = criarServico();
    service.llm.mockResolvedValue('Salário');

    await service.suggestCategory('Ordenado', USER);

    expect(service.llm).toHaveBeenCalledWith('Ordenado', ['Supermercado', 'Restaurantes', 'Salário', 'Diversos', 'Presentes', 'Outros', 'Sem Categoria']);
  });

  it('as categorias com papel nunca são candidatas', async () => {
    const { service } = criarServico();
    service.llm.mockResolvedValue(undefined);

    await service.suggestCategory('Continente', USER, 'Saída');

    expect(service.llm.mock.calls[0]?.[1]).not.toContain('Pagamento de cartão');
  });

  it('o último recurso compara sem maiúsculas, acentos nem pontuação', async () => {
    historico = [linha('Ordenado', SALARIO, 5)];
    const { service } = criarServico();
    config.ai.categoriasUltimoRecurso = ['SALARIO'];
    service.llm.mockResolvedValue(undefined);

    const result = await service.suggestCategory('Ordenado', USER, 'Entrada');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'historico' }));
    expect(sugestaoDe(result).categoria.id).toBe(SALARIO.id.toString());
    expect(service.ultimosPedidos[0]).toEqual(['Salário']);
  });

  it('o último recurso distingue nomes que só diferem nos dígitos', async () => {
    historico = [linha('Ordenado', SALARIO, 5)];
    const { service } = criarServico();
    config.ai.categoriasUltimoRecurso = ['Salário 2'];
    service.llm.mockResolvedValue(undefined);

    const result = await service.suggestCategory('Ordenado', USER, 'Entrada');

    // "Salário" is not "Salário 2", so it is a normal categoria: the history answers and the LLM is not asked
    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'historico' }));
    expect(sugestaoDe(result).categoria.id).toBe(SALARIO.id.toString());
    expect(service.llm).not.toHaveBeenCalled();
  });

  it('uma resposta do LLM fora das candidatas é rejeitada', async () => {
    const { service } = criarServico();
    service.llm.mockResolvedValue('Salário');

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.isSuccess).toBe(true);
    expect(result.getValue()).toBeNull();
  });

  it('uma descrição sem letras salta o histórico', async () => {
    historico = [linha('123', SUPERMERCADO, 5)];
    const { service, transacaoRepo } = criarServico();
    service.llm.mockResolvedValue('Supermercado');

    const result = await service.suggestCategory('123', USER, 'Saída');

    expect(sugestaoDe(result).origem).toBe('llm');
    expect(transacaoRepo.findHistoricoDescricoes).not.toHaveBeenCalled();
  });

  it('o histórico prefere a categoria normal mesmo com menos registos', async () => {
    historico = [linha('Continente', OUTROS, 50), linha('Continente', SUPERMERCADO, 3)];
    const { service } = criarServico();

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'historico' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
    expect(service.llm).not.toHaveBeenCalled();
  });

  it('histórico só de último recurso não responde logo: o LLM com outra categoria ganha', async () => {
    historico = [linha('Continente', OUTROS, 50)];
    const { service } = criarServico();
    service.llm.mockResolvedValue('Supermercado');

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'llm' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
  });

  it('sem outra resposta, devolve a de último recurso do histórico', async () => {
    historico = [linha('Continente', OUTROS, 5)];
    const { service } = criarServico();
    service.llm.mockResolvedValue(undefined);

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'historico' }));
    expect(sugestaoDe(result).categoria.id).toBe(OUTROS.id.toString());
  });

  it('a resposta de último recurso do LLM ganha à do histórico', async () => {
    historico = [linha('Continente', SEM_CATEGORIA, 5)];
    const { service } = criarServico();
    service.llm.mockResolvedValue('Outros');

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'llm' }));
    expect(sugestaoDe(result).categoria.id).toBe(OUTROS.id.toString());
  });

  it('sem descrição igual, uma parecida responde (origem semelhante)', async () => {
    historico = [linha('Continente Bom Dia', SUPERMERCADO, 3), linha('Pingo Doce', RESTAURANTES, 2)];
    const { service } = criarServico();

    const result = await service.suggestCategory('Continente Matosinhos', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'semelhante' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
    expect(service.llm).not.toHaveBeenCalled();
  });

  it('a descrição igual ganha à parecida', async () => {
    historico = [linha('Continente', RESTAURANTES, 1), linha('Continente Bom Dia', SUPERMERCADO, 10)];
    const { service } = criarServico();

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'historico' }));
    expect(sugestaoDe(result).categoria.id).toBe(RESTAURANTES.id.toString());
  });

  it('nas parecidas ganha a categoria com mais votos', async () => {
    historico = [linha('Continente Bom Dia', SUPERMERCADO, 5), linha('Continente Gaia', RESTAURANTES, 1)];
    const { service } = criarServico();

    const result = await service.suggestCategory('Continente Matosinhos', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'semelhante' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
  });

  it('abaixo do limiar passa ao LLM', async () => {
    // "compra" and "continente" are each in one of the 2 descricoes: both semelhanças are 0.5
    historico = [linha('Compra Fnac', PRESENTES, 3), linha('Continente Bom Dia', SUPERMERCADO, 1)];
    const { service } = criarServico();
    service.llm.mockResolvedValue('Restaurantes');

    const result = await service.suggestCategory('Compra Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'llm' }));
    expect(sugestaoDe(result).categoria.id).toBe(RESTAURANTES.id.toString());
  });

  it('o limiar vem da config', async () => {
    historico = [linha('Compra Fnac', PRESENTES, 3), linha('Continente Bom Dia', SUPERMERCADO, 1)];
    const { service } = criarServico();
    config.ai.limiarSemelhanca = 0.4;

    const result = await service.suggestCategory('Compra Continente', USER, 'Saída');

    // Votes: 3 × 0.5 for Presentes against 1 × 0.5 for Supermercado
    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'semelhante' }));
    expect(sugestaoDe(result).categoria.id).toBe(PRESENTES.id.toString());
    expect(service.llm).not.toHaveBeenCalled();
  });

  it('a parecida de último recurso não ganha ao LLM', async () => {
    historico = [linha('Continente Bom Dia', OUTROS, 5)];
    const { service } = criarServico();
    service.llm.mockResolvedValue('Supermercado');

    const result = await service.suggestCategory('Continente Matosinhos', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'llm' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
  });

  it('sem outra resposta, devolve a parecida de último recurso antes da igual de último recurso', async () => {
    historico = [linha('Continente', SEM_CATEGORIA, 5), linha('Continente Bom Dia', OUTROS, 5)];
    const { service } = criarServico();
    service.llm.mockResolvedValue(undefined);

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'semelhante' }));
    expect(sugestaoDe(result).categoria.id).toBe(OUTROS.id.toString());
  });

  it('a parecida normal ganha à igual de último recurso', async () => {
    historico = [linha('Continente', OUTROS, 50), linha('Continente Bom Dia', SUPERMERCADO, 1)];
    const { service } = criarServico();

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'semelhante' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
    expect(service.llm).not.toHaveBeenCalled();
  });

  it('o LLM recebe as categorias de último recurso', async () => {
    const { service } = criarServico();
    service.llm.mockResolvedValue('Supermercado');

    await service.suggestCategory('Continente', USER, 'Saída');

    expect(service.ultimosPedidos[0]).toEqual(['Outros', 'Sem Categoria']);
  });

  it('o LLM pode responder com o número', async () => {
    const { service } = criarServico();
    service.llm.mockResolvedValue('2');

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'llm' }));
    expect(sugestaoDe(result).categoria.id).toBe(RESTAURANTES.id.toString());
  });

  it('o prompt numera as categorias e pede o número', async () => {
    const { categoriaRepo, grupoCategoriaRepo, transacaoRepo, logger, llmClient } = criarServico();
    llmClient.completar.mockResolvedValue('1');
    const service = new AICategorizationService(
      categoriaRepo as unknown as ICategoriaRepo,
      grupoCategoriaRepo as unknown as IGrupoCategoriaRepo,
      transacaoRepo as unknown as ITransacaoRepo,
      llmClient,
      logger
    );

    const result = await service.suggestCategory('Continente', USER, 'Saída');

    const sistema = llmClient.completar.mock.calls[0]?.[0][0]?.content ?? '';
    expect(sistema).toContain('1. Supermercado');
    expect(sistema).toContain('2. Restaurantes');
    expect(sistema).toContain('Usa "Outros", "Sem Categoria" apenas em último caso');
    expect(sistema).toContain('Responde APENAS com o número');
    expect(result.getValue()).toEqual(expect.objectContaining({ origem: 'llm' }));
    expect(sugestaoDe(result).categoria.id).toBe(SUPERMERCADO.id.toString());
  });

  it('pede ao LLM o modelo e os parâmetros da categorização (F0012)', async () => {
    const categorizacaoOriginal = config.ai.llm.categorizacao;
    // Builds the repos and the fake clients; the real service is built below, with the real pedirAoLlm
    const { categoriaRepo, grupoCategoriaRepo, transacaoRepo, logger, llmClient } = criarServico();
    config.ai.llm.categorizacao = { model: 'modelo-de-teste', maxTokens: 321, reasoningEffort: 'low', includeReasoning: false };
    const completar = llmClient.completar.mockResolvedValue('Supermercado');

    try {
      const service = new AICategorizationService(
        categoriaRepo as unknown as ICategoriaRepo,
        grupoCategoriaRepo as unknown as IGrupoCategoriaRepo,
        transacaoRepo as unknown as ITransacaoRepo,
        llmClient,
        logger
      );

      const result = await service.suggestCategory('Pingo Doce', USER, 'Saída');

      expect(sugestaoDe(result).origem).toBe('llm');
      expect(completar).toHaveBeenCalledTimes(1);
      expect(completar).toHaveBeenCalledWith(
        expect.any(Array),
        { model: 'modelo-de-teste', maxTokens: 321, reasoningEffort: 'low', includeReasoning: false }
      );
    } finally {
      config.ai.llm.categorizacao = categorizacaoOriginal;
    }
  });
});

describe('interpretarRespostaLlm', () => {
  const OUTRAS_DESPESAS = categoria('CAT00000000009', 'Outras Despesas (Outros)');
  const RENDA_2 = categoria('CAT00000000010', 'Renda 2');
  const candidatas = [SUPERMERCADO, RESTAURANTES, OUTRAS_DESPESAS, RENDA_2];

  it.each([
    ['2', RESTAURANTES],
    [' 2. ', RESTAURANTES],
    ['2)', RESTAURANTES],
    ['2. Supermercado', RESTAURANTES],
    ['Outras Despesas Outros', OUTRAS_DESPESAS],
    ['outras despesas (OUTROS)', OUTRAS_DESPESAS],
    ['supermercado', SUPERMERCADO],
    ['Renda 2', RENDA_2],
    ['renda-2', RENDA_2],
    ['4', RENDA_2]
  ])('"%s" corresponde a uma candidata', (resposta, esperada) => {
    expect(interpretarRespostaLlm(resposta, candidatas)?.id.toString()).toBe(esperada.id.toString());
  });

  it.each(['0', '99', 'Inexistente', ''])('"%s" não corresponde a nenhuma', (resposta) => {
    expect(interpretarRespostaLlm(resposta, candidatas)).toBeNull();
  });
});

describe('agregarMetricas — métricas da sugestão (F0011)', () => {
  // 15 Mar 2026: the 12 months go from Apr 2025 to Mar 2026, across the turn of the year
  const AGORA = new Date(2026, 2, 15, 10, 30);

  function linhaMetrica(origem: string, ano: number, mes: number, sugestoes: number, aceites: number): IMetricaSugestaoLinha {
    return { origem, ano, mes, sugestoes, aceites };
  }

  it('desde é o dia 1, 00:00, do mês 11 meses antes do atual', () => {
    expect(inicioDasMetricas(AGORA)).toEqual(new Date(2025, 3, 1, 0, 0, 0, 0));
    expect(agregarMetricas([], AGORA).desde).toBe('2025-04-01');
    expect(agregarMetricas([], new Date(2026, 10, 15)).desde).toBe('2025-12-01');
  });

  it('sem linhas: 3 origens por ordem e 12 meses, tudo a zero e taxa null', () => {
    const metricas = agregarMetricas([], AGORA);

    expect(metricas.total).toEqual({ sugestoes: 0, aceites: 0, taxaAcerto: null });
    expect(metricas.porOrigem.map(o => o.origem)).toEqual(['historico', 'semelhante', 'llm']);
    expect(metricas.porOrigem.every(o => o.sugestoes === 0 && o.taxaAcerto === null)).toBe(true);
    expect(metricas.porMes).toHaveLength(12);
    expect(metricas.porMes.every(m => m.sugestoes === 0 && m.taxaAcerto === null)).toBe(true);
  });

  it('os 12 meses vão do mais antigo ao atual, com a passagem de ano', () => {
    const meses = agregarMetricas([], AGORA).porMes.map(m => `${m.ano}-${m.mes}`);

    expect(meses).toEqual([
      '2025-4', '2025-5', '2025-6', '2025-7', '2025-8', '2025-9', '2025-10', '2025-11', '2025-12',
      '2026-1', '2026-2', '2026-3'
    ]);
  });

  it('soma as linhas por origem e por mês, e os totais são a soma das linhas', () => {
    const metricas = agregarMetricas([
      linhaMetrica('historico', 2025, 12, 4, 4),
      linhaMetrica('llm', 2025, 12, 2, 1),
      linhaMetrica('llm', 2026, 3, 4, 1),
      linhaMetrica('semelhante', 2026, 1, 5, 3)
    ], AGORA);

    expect(metricas.total).toEqual({ sugestoes: 15, aceites: 9, taxaAcerto: 9 / 15 });
    expect(metricas.porOrigem).toEqual([
      { origem: 'historico', sugestoes: 4, aceites: 4, taxaAcerto: 1 },
      { origem: 'semelhante', sugestoes: 5, aceites: 3, taxaAcerto: 0.6 },
      { origem: 'llm', sugestoes: 6, aceites: 2, taxaAcerto: 2 / 6 }
    ]);
    expect(metricas.porMes.find(m => m.ano === 2025 && m.mes === 12)).toEqual({ ano: 2025, mes: 12, sugestoes: 6, aceites: 5, taxaAcerto: 5 / 6 });
    expect(metricas.porMes.find(m => m.ano === 2026 && m.mes === 3)).toEqual({ ano: 2026, mes: 3, sugestoes: 4, aceites: 1, taxaAcerto: 0.25 });
    expect(metricas.porMes.find(m => m.ano === 2026 && m.mes === 2)?.taxaAcerto).toBeNull();
  });

  it('uma origem desconhecida é ignorada', () => {
    const metricas = agregarMetricas([
      linhaMetrica('historico', 2026, 2, 2, 1),
      linhaMetrica('manual', 2026, 2, 10, 10)
    ], AGORA);

    expect(metricas.total).toEqual({ sugestoes: 2, aceites: 1, taxaAcerto: 0.5 });
    expect(metricas.porMes.find(m => m.ano === 2026 && m.mes === 2)?.sugestoes).toBe(2);
  });
});

describe('AICategorizationService.obterMetricas (F0011)', () => {
  function criar(findMetricasSugestao: jest.Mock<(userDomainId: string | undefined, desde: Date) => Promise<IMetricaSugestaoLinha[]>>) {
    const logger = { error: jest.fn(), info: jest.fn() };
    const service = new AICategorizationService(
      {} as unknown as ICategoriaRepo,
      {} as unknown as IGrupoCategoriaRepo,
      { findMetricasSugestao } as unknown as ITransacaoRepo,
      { disponivel: false, completar: jest.fn<ILlmClient['completar']>() },
      logger
    );
    return { service, logger };
  }

  it('pede ao repo as linhas do utilizador desde o início do período', async () => {
    const find = jest.fn<(userDomainId: string | undefined, desde: Date) => Promise<IMetricaSugestaoLinha[]>>(async () => []);
    const { service } = criar(find);

    const result = await service.obterMetricas(USER);

    expect(result.isSuccess).toBe(true);
    expect(find).toHaveBeenCalledWith(USER, inicioDasMetricas(new Date()));
    expect(result.getValue().porMes).toHaveLength(12);
  });

  it('um erro do repo dá uma falha com mensagem', async () => {
    const find = jest.fn<(userDomainId: string | undefined, desde: Date) => Promise<IMetricaSugestaoLinha[]>>(async () => { throw new Error('BD em baixo'); });
    const { service, logger } = criar(find);

    const result = await service.obterMetricas(undefined);

    expect(result.isFailure).toBe(true);
    expect(result.error).toBe('Erro ao calcular as métricas da sugestão');
    expect(logger.error).toHaveBeenCalled();
  });
});
