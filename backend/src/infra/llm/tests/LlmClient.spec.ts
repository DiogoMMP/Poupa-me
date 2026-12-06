import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import config from '../../../config/index.js';
import LlmClient from '../LlmClient.js';
import type { ILlmMensagem, ILlmPedidoOpcoes } from '../ILlmClient.js';

const CHAVE = 'gsk_chave_secreta_de_teste';
const PEDIDO: ILlmPedidoOpcoes = { model: 'openai/gpt-oss-20b', maxTokens: 15 };
const MENSAGENS: ILlmMensagem[] = [
  { role: 'system', content: 'Escolhe uma categoria.' },
  { role: 'user', content: 'A despesa é: "Continente"' }
];

type FetchMock = jest.Mock<(url: string, init?: RequestInit) => Promise<Response>>;

function respostaJson(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('LlmClient.completar — API compatível com a da OpenAI (F0011)', () => {
  const fetchOriginal = global.fetch;
  let fetchMock: FetchMock;
  let logger: { error: jest.Mock };
  let cliente: LlmClient;
  let llmOriginal: typeof config.ai.llm;

  beforeEach(() => {
    fetchMock = jest.fn<(url: string, init?: RequestInit) => Promise<Response>>();
    global.fetch = fetchMock as unknown as typeof fetch;
    logger = { error: jest.fn() };
    llmOriginal = { ...config.ai.llm };
    config.ai.llm.baseUrl = 'https://api.groq.com/openai/v1';
    config.ai.llm.apiKey = CHAVE;
    config.ai.llm.timeoutMs = 50;
    cliente = new LlmClient(logger);
  });

  afterEach(() => {
    global.fetch = fetchOriginal;
    config.ai.llm = llmOriginal;
  });

  /** The key must never reach the logs, in any argument. */
  function esperarChaveForaDosLogs() {
    for (const argumentos of logger.error.mock.calls) {
      expect(JSON.stringify(argumentos)).not.toContain(CHAVE);
    }
  }

  it('uma resposta 200 válida devolve o conteúdo e envia o pedido esperado', async () => {
    fetchMock.mockResolvedValue(respostaJson({ choices: [{ message: { role: 'assistant', content: 'Supermercado' } }] }));

    const conteudo = await cliente.completar(MENSAGENS, PEDIDO);

    expect(conteudo).toBe('Supermercado');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual(expect.objectContaining({ Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' }));
    const corpo = JSON.parse(String(init?.body));
    expect(corpo).toEqual({ model: 'openai/gpt-oss-20b', messages: MENSAGENS, max_completion_tokens: 15, temperature: 0 });
    expect(corpo).not.toHaveProperty('max_tokens');
    expect(corpo).not.toHaveProperty('reasoning_effort');
    expect(corpo).not.toHaveProperty('include_reasoning');
    expect(corpo).not.toHaveProperty('reasoning_format');
    expect(logger.error).not.toHaveBeenCalled();
  });

  it.each([429, 500])('uma resposta %d devolve null e regista o status', async (status) => {
    fetchMock.mockResolvedValue(respostaJson({ error: { message: 'limite atingido' } }, status));

    const conteudo = await cliente.completar(MENSAGENS, PEDIDO);

    expect(conteudo).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), status, expect.stringContaining('limite atingido'));
    esperarChaveForaDosLogs();
  });

  it('o corpo de um erro é cortado a 300 caracteres no log', async () => {
    fetchMock.mockResolvedValue(new Response('x'.repeat(1000), { status: 401 }));

    await cliente.completar(MENSAGENS, PEDIDO);

    const corpoRegistado = logger.error.mock.calls[0]?.[2] as string;
    expect(corpoRegistado).toHaveLength(300);
  });

  it.each([
    ['sem choices', {}],
    ['choices vazio', { choices: [] }],
    ['conteúdo vazio', { choices: [{ message: { content: '  ' } }] }],
    ['conteúdo que não é string', { choices: [{ message: { content: 42 } }] }]
  ])('uma resposta %s devolve null', async (_caso, corpo) => {
    fetchMock.mockResolvedValue(respostaJson(corpo));

    expect(await cliente.completar(MENSAGENS, PEDIDO)).toBeNull();
    expect(logger.error).toHaveBeenCalled();
    esperarChaveForaDosLogs();
  });

  it('envia reasoning_effort e include_reasoning quando estão no pedido', async () => {
    fetchMock.mockResolvedValue(respostaJson({ choices: [{ message: { role: 'assistant', content: 'Supermercado' } }] }));

    await cliente.completar(MENSAGENS, { ...PEDIDO, reasoningEffort: 'low', includeReasoning: false });

    const corpo = JSON.parse(String(fetchMock.mock.calls[0]![1]?.body));
    expect(corpo).toEqual(expect.objectContaining({ reasoning_effort: 'low', include_reasoning: false }));
    expect(corpo).not.toHaveProperty('reasoning_format');
  });

  it('o modelo vem do pedido, não do cliente', async () => {
    fetchMock.mockImplementation(async () => respostaJson({ choices: [{ message: { role: 'assistant', content: 'Supermercado' } }] }));

    await cliente.completar(MENSAGENS, { ...PEDIDO, model: 'openai/gpt-oss-20b' });
    await cliente.completar(MENSAGENS, { ...PEDIDO, model: 'openai/gpt-oss-120b' });

    const modelos = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).model);
    expect(modelos).toEqual(['openai/gpt-oss-20b', 'openai/gpt-oss-120b']);
  });

  it('resposta só com raciocínio e finish_reason length devolve null e regista o limite', async () => {
    fetchMock.mockResolvedValue(respostaJson({ choices: [{ message: { content: '', reasoning: 'a pensar' }, finish_reason: 'length' }] }));

    expect(await cliente.completar(MENSAGENS, PEDIDO)).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('finish_reason: length'), 'openai/gpt-oss-20b', 15);
    esperarChaveForaDosLogs();
  });

  it('resposta sem conteúdo regista o modelo e o finish_reason', async () => {
    fetchMock.mockResolvedValue(respostaJson({ choices: [{ message: { content: '' }, finish_reason: 'stop' }] }));

    expect(await cliente.completar(MENSAGENS, PEDIDO)).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('finish_reason: %s'), 'openai/gpt-oss-20b', 'stop');
    esperarChaveForaDosLogs();
  });

  it('resposta sem conteúdo nem finish_reason regista desconhecido', async () => {
    fetchMock.mockResolvedValue(respostaJson({ choices: [{ message: { content: '' } }] }));

    expect(await cliente.completar(MENSAGENS, PEDIDO)).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), 'openai/gpt-oss-20b', 'desconhecido');
    esperarChaveForaDosLogs();
  });

  it('JSON inválido devolve null', async () => {
    fetchMock.mockResolvedValue(new Response('{ não é json', { status: 200 }));

    expect(await cliente.completar(MENSAGENS, PEDIDO)).toBeNull();
    expect(logger.error).toHaveBeenCalled();
    esperarChaveForaDosLogs();
  });

  it('um timeout aborta o pedido e devolve null', async () => {
    // A fetch that only ends when its signal is aborted
    fetchMock.mockImplementation((_url, init) => new Promise<Response>((_resolver, rejeitar) => {
      init?.signal?.addEventListener('abort', () => rejeitar(new DOMException('This operation was aborted', 'AbortError')));
    }));

    const conteudo = await cliente.completar(MENSAGENS, PEDIDO);

    expect(conteudo).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('timeout'));
    esperarChaveForaDosLogs();
  });

  it('um erro de rede devolve null', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    expect(await cliente.completar(MENSAGENS, PEDIDO)).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), 'fetch failed');
    esperarChaveForaDosLogs();
  });

  it('sem chave, não está disponível e não chama o fetch', async () => {
    config.ai.llm.apiKey = undefined;
    const semChave = new LlmClient(logger);

    expect(semChave.disponivel).toBe(false);
    expect(await semChave.completar(MENSAGENS, PEDIDO)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });
});
