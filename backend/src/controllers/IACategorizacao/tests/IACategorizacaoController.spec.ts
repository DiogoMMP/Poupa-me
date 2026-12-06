import { jest, describe, it, expect } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IACategorizacaoController from '../IACategorizacaoController.js';
import { Result } from '../../../core/logic/Result.js';
import type IIACategorizacaoService from '../../../services/IACategorizacao/IIACategorizacaoService.js';
import type { ISugestaoCategoriaDTO } from '../../../dto/ISugestaoCategoriaDTO.js';
import type { IMetricasSugestaoDTO } from '../../../dto/IMetricasSugestaoDTO.js';

const USER = { id: 'USR00000000001', role: 'User' };
const ADMIN = { id: 'USR00000000002', role: 'Admin' };

const SUGESTAO = {
  categoria: { id: 'CAT00000000001', nome: 'Supermercado' },
  origem: 'historico'
} as unknown as ISugestaoCategoriaDTO;

function criarRes() {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
    send: jest.fn()
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  res.send.mockReturnValue(res);
  return res;
}

function criar(sugestao: Result<ISugestaoCategoriaDTO | null> = Result.ok(SUGESTAO), metricas: Result<IMetricasSugestaoDTO> = Result.ok({} as IMetricasSugestaoDTO)) {
  const service = {
    suggestCategory: jest.fn<IIACategorizacaoService['suggestCategory']>().mockResolvedValue(sugestao),
    obterMetricas: jest.fn<IIACategorizacaoService['obterMetricas']>().mockResolvedValue(metricas)
  };
  const controller = new IACategorizacaoController(service as unknown as IIACategorizacaoService);
  return { controller, service };
}

async function sugerir(controller: IACategorizacaoController, query: Record<string, unknown>, currentUser: unknown = USER) {
  const res = criarRes();
  const next = jest.fn();
  await controller.sugerirCategoria({ query, currentUser } as unknown as Request, res as unknown as Response, next as unknown as NextFunction);
  return { res, next };
}

describe('IACategorizacaoController.sugerirCategoria', () => {
  it.each([
    ['sem descrição', {}],
    ['descrição só com espaços', { description: '   ' }],
    ['descrição repetida (array)', { description: ['a', 'b'] }],
    ['descrição com mais de 500 caracteres', { description: 'a'.repeat(501) }]
  ])('%s → 400, sem chamar o serviço', async (_caso, query) => {
    const { controller, service } = criar();

    const { res } = await sugerir(controller, query);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.suggestCategory).not.toHaveBeenCalled();
  });

  it('aceita uma descrição com exatamente 500 caracteres', async () => {
    const { controller, service } = criar();

    const { res } = await sugerir(controller, { description: 'a'.repeat(500) });

    expect(res.status).toHaveBeenCalledWith(200);
    expect(service.suggestCategory).toHaveBeenCalled();
  });

  it('passa ao serviço a descrição sem espaços nas pontas (nunca mais de 500 caracteres)', async () => {
    const { controller, service } = criar();

    await sugerir(controller, { description: `  ${'a'.repeat(500)}   ` });

    expect(service.suggestCategory).toHaveBeenCalledWith('a'.repeat(500), USER.id, undefined);
  });

  it('tipo inválido → 400', async () => {
    const { controller, service } = criar();

    const { res } = await sugerir(controller, { description: 'Continente', tipo: 'Ambos' });

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.suggestCategory).not.toHaveBeenCalled();
  });

  it('sem utilizador autenticado → 401', async () => {
    const { controller, service } = criar();

    const { res } = await sugerir(controller, { description: 'Continente' }, null);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(service.suggestCategory).not.toHaveBeenCalled();
  });

  it('com sugestão → 200 com a sugestão, pedida com a descrição, o utilizador e o tipo', async () => {
    const { controller, service } = criar();

    const { res } = await sugerir(controller, { description: 'Continente', tipo: 'Saída' });

    expect(service.suggestCategory).toHaveBeenCalledWith('Continente', USER.id, 'Saída');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(SUGESTAO);
  });

  it('o Admin usa o seu próprio histórico', async () => {
    const { controller, service } = criar();

    await sugerir(controller, { description: 'Continente' }, ADMIN);

    expect(service.suggestCategory).toHaveBeenCalledWith('Continente', ADMIN.id, undefined);
  });

  it('sem sugestão → 204 sem corpo', async () => {
    const { controller } = criar(Result.ok<ISugestaoCategoriaDTO | null>(null));

    const { res } = await sugerir(controller, { description: 'Continente' });

    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.send).toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it('falha do serviço → 500 com o erro', async () => {
    const { controller } = criar(Result.fail<ISugestaoCategoriaDTO | null>('AI_SERVICE_UNAVAILABLE'));

    const { res } = await sugerir(controller, { description: 'Continente' });

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'AI_SERVICE_UNAVAILABLE' });
  });
});

describe('IACategorizacaoController.obterMetricas', () => {
  async function metricas(controller: IACategorizacaoController, currentUser: unknown) {
    const res = criarRes();
    await controller.obterMetricas({ currentUser } as unknown as Request, res as unknown as Response, jest.fn() as unknown as NextFunction);
    return res;
  }

  it('um User vê só as suas métricas', async () => {
    const { controller, service } = criar();

    const res = await metricas(controller, USER);

    expect(service.obterMetricas).toHaveBeenCalledWith(USER.id);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('um Admin vê as de todos (sem utilizador)', async () => {
    const { controller, service } = criar();

    await metricas(controller, ADMIN);

    expect(service.obterMetricas).toHaveBeenCalledWith(undefined);
  });

  it('falha do serviço → 500', async () => {
    const { controller } = criar(undefined, Result.fail<IMetricasSugestaoDTO>('Erro ao calcular as métricas da sugestão'));

    const res = await metricas(controller, USER);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
