import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import LlmClient, { type ILlmMensagem } from '../LlmClient.js';

const CHAVE = 'gsk_chave_secreta_de_teste';
const OPCOES = { baseUrl: 'https://api.groq.com/openai/v1', apiKey: CHAVE, model: 'llama-3.1-8b-instant', timeoutMs: 50 };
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

  beforeEach(() => {
    fetchMock = jest.fn<(url: string, init?: RequestInit) => Promise<Response>>();
    global.fetch = fetchMock as unknown as typeof fetch;
    logger = { error: jest.fn() };
    cliente = new LlmClient(OPCOES, logger);
  });

  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  /** The key must never reach the logs, in any argument. */
  function esperarChaveForaDosLogs() {
    for (const argumentos of logger.error.mock.calls) {
      expect(JSON.stringify(argumentos)).not.toContain(CHAVE);
    }
  }

  it('uma resposta 200 válida devolve o conteúdo e envia o pedido esperado', async () => {
    fetchMock.mockResolvedValue(respostaJson({ choices: [{ message: { role: 'assistant', content: 'Supermercado' } }] }));

    const conteudo = await cliente.completar(MENSAGENS, 15);

    expect(conteudo).toBe('Supermercado');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual(expect.objectContaining({ Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' }));
    expect(JSON.parse(String(init?.body))).toEqual({ model: 'llama-3.1-8b-instant', messages: MENSAGENS, max_tokens: 15, temperature: 0 });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it.each([429, 500])('uma resposta %d devolve null e regista o status', async (status) => {
    fetchMock.mockResolvedValue(respostaJson({ error: { message: 'limite atingido' } }, status));

    const conteudo = await cliente.completar(MENSAGENS, 15);

    expect(conteudo).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), status, expect.stringContaining('limite atingido'));
    esperarChaveForaDosLogs();
  });

  it('o corpo de um erro é cortado a 300 caracteres no log', async () => {
    fetchMock.mockResolvedValue(new Response('x'.repeat(1000), { status: 401 }));

    await cliente.completar(MENSAGENS, 15);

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

    expect(await cliente.completar(MENSAGENS, 15)).toBeNull();
    expect(logger.error).toHaveBeenCalled();
    esperarChaveForaDosLogs();
  });

  it('JSON inválido devolve null', async () => {
    fetchMock.mockResolvedValue(new Response('{ não é json', { status: 200 }));

    expect(await cliente.completar(MENSAGENS, 15)).toBeNull();
    expect(logger.error).toHaveBeenCalled();
    esperarChaveForaDosLogs();
  });

  it('um timeout aborta o pedido e devolve null', async () => {
    // A fetch that only ends when its signal is aborted
    fetchMock.mockImplementation((_url, init) => new Promise<Response>((_resolver, rejeitar) => {
      init?.signal?.addEventListener('abort', () => rejeitar(new DOMException('This operation was aborted', 'AbortError')));
    }));

    const conteudo = await cliente.completar(MENSAGENS, 15);

    expect(conteudo).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('timeout'));
    esperarChaveForaDosLogs();
  });

  it('um erro de rede devolve null', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    expect(await cliente.completar(MENSAGENS, 15)).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), 'fetch failed');
    esperarChaveForaDosLogs();
  });
});
