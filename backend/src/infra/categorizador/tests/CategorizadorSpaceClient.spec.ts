import { jest, describe, it, expect } from '@jest/globals';
import config from '../../../config/index.js';
import CategorizadorSpaceClient from '../CategorizadorSpaceClient.js';

describe('CategorizadorSpaceClient — disponibilidade', () => {
  it('sem HF_SPACE_ID, não está disponível e predict devolve null', async () => {
    const spaceIdOriginal = config.ai.spaceId;
    config.ai.spaceId = undefined;
    const logger = { error: jest.fn() };

    try {
      const cliente = new CategorizadorSpaceClient(logger);

      expect(cliente.disponivel).toBe(false);
      expect(await cliente.predict('x', [])).toBeNull();
      expect(logger.error).not.toHaveBeenCalled();
    } finally {
      config.ai.spaceId = spaceIdOriginal;
    }
  });
});

describe('CategorizadorSpaceClient.validar — contrato do Space', () => {
  const candidatas = ['CAT00000000001', 'CAT00000000002'];

  it('aceita a saída do Gradio como string JSON dentro de um array', () => {
    const resposta = [JSON.stringify({ categoriaId: 'CAT00000000002', confianca: 0.75, versaoModelo: 'v1' })];

    expect(CategorizadorSpaceClient.validar(resposta, candidatas))
      .toEqual({ valida: true, previsao: { categoriaId: 'CAT00000000002', confianca: 0.75 } });
  });

  it('aceita a saída já decodificada', () => {
    const resposta = [{ categoriaId: 'CAT00000000001', confianca: 1, versaoModelo: null }];

    expect(CategorizadorSpaceClient.validar(resposta, candidatas).previsao)
      .toEqual({ categoriaId: 'CAT00000000001', confianca: 1 });
  });

  it('categoriaId null é uma resposta válida sem previsão', () => {
    const resposta = [JSON.stringify({ categoriaId: null, confianca: null, versaoModelo: null })];

    expect(CategorizadorSpaceClient.validar(resposta, candidatas)).toEqual({ valida: true, previsao: null });
  });

  it.each([
    ['uma categoria fora das candidatas', [JSON.stringify({ categoriaId: 'CAT00000000009', confianca: 0.9 })]],
    ['uma confiança fora de [0, 1]', [JSON.stringify({ categoriaId: 'CAT00000000001', confianca: 1.5 })]],
    ['sem confiança', [JSON.stringify({ categoriaId: 'CAT00000000001' })]],
    ['JSON inválido', ['{ não é json']],
    ['vazia', []]
  ])('rejeita %s', (_caso, resposta) => {
    expect(CategorizadorSpaceClient.validar(resposta, candidatas)).toEqual({ valida: false, previsao: null });
  });
});
