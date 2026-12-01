import { Service, Inject } from 'typedi';
import config from '../../config/index.js';
import type ILlmClient from './ILlmClient.js';
import type { ILlmMensagem, ILlmPedidoOpcoes } from './ILlmClient.js';

export interface ILlmClientOpcoes {
    /** Base URL of an OpenAI-compatible API, without the trailing /chat/completions (Groq by default). */
    baseUrl: string;
    apiKey: string | undefined;
    timeoutMs: number;
}

/** Most characters of an error response body that are logged. */
const MAX_CORPO_ERRO = 300;

/**
 * Client of an OpenAI-compatible chat completions API (camada 3 of the categoria suggestion, F0011; Groq by default).
 * Every failure (HTTP error, timeout, network error, malformed or empty answer) resolves to null, so the caller just
 * moves on. The API key and the headers are never logged.
 */
@Service()
export default class LlmClient implements ILlmClient {
    private opcoes: ILlmClientOpcoes;

    constructor(
        @Inject('logger') private logger: { error: (...args: unknown[]) => void }
    ) {
        this.opcoes = { baseUrl: config.ai.llm.baseUrl, apiKey: config.ai.llm.apiKey, timeoutMs: config.ai.llm.timeoutMs };
    }

    /** False when there is no LLM_API_KEY: the caller skips the LLM. */
    get disponivel(): boolean {
        return !!this.opcoes.apiKey;
    }

    /**
     * Asks the model in pedido to complete the conversation, with pedido.maxTokens as max_completion_tokens and the reasoning parameters only when set.
     * @returns The content of the first choice, or null when the call fails or the answer is empty.
     */
    public async completar(messages: ILlmMensagem[], pedido: ILlmPedidoOpcoes): Promise<string | null> {
        if (!this.disponivel) return null;
        const controlador = new AbortController();
        const temporizador = setTimeout(() => controlador.abort(), this.opcoes.timeoutMs);
        try {
            const resposta = await fetch(`${this.opcoes.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${this.opcoes.apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: pedido.model,
                    messages,
                    max_completion_tokens: pedido.maxTokens,
                    temperature: 0,
                    ...(pedido.reasoningEffort !== undefined && { reasoning_effort: pedido.reasoningEffort }),
                    ...(pedido.includeReasoning !== undefined && { include_reasoning: pedido.includeReasoning })
                }),
                signal: controlador.signal
            });

            if (!resposta.ok) {
                const corpo = await resposta.text().catch(() => '');
                this.logger.error('LlmClient: o LLM respondeu %d: %s', resposta.status, corpo.slice(0, MAX_CORPO_ERRO));
                return null;
            }

            const dados: unknown = await resposta.json();
            const conteudo = LlmClient.extrairConteudo(dados);
            if (conteudo === null) {
                const finishReason = LlmClient.extrairFinishReason(dados);
                if (finishReason === 'length') {
                    this.logger.error('LlmClient: resposta do modelo %s sem conteúdo (finish_reason: length); o limite de %d tokens esgotou-se antes da resposta', pedido.model, pedido.maxTokens);
                } else {
                    this.logger.error('LlmClient: resposta do modelo %s sem conteúdo (finish_reason: %s)', pedido.model, finishReason ?? 'desconhecido');
                }
            }
            return conteudo;
        } catch (e) {
            if (controlador.signal.aborted) {
                this.logger.error(`LlmClient: timeout de ${this.opcoes.timeoutMs} ms no LLM`);
            } else {
                this.logger.error('LlmClient: chamada ao LLM falhou: %s', e instanceof Error ? e.message : String(e));
            }
            return null;
        } finally {
            clearTimeout(temporizador);
        }
    }

    /** `choices[0].message.content` when it is a non-empty string, otherwise null. */
    private static extrairConteudo(dados: unknown): string | null {
        if (!dados || typeof dados !== 'object') return null;
        const choices = (dados as { choices?: unknown }).choices;
        if (!Array.isArray(choices)) return null;
        const conteudo = (choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content;
        return typeof conteudo === 'string' && conteudo.trim().length > 0 ? conteudo : null;
    }

    /** `choices[0].finish_reason` when it is a string, otherwise undefined. */
    private static extrairFinishReason(dados: unknown): string | undefined {
        if (!dados || typeof dados !== 'object') return undefined;
        const choices = (dados as { choices?: unknown }).choices;
        if (!Array.isArray(choices)) return undefined;
        const finishReason = (choices[0] as { finish_reason?: unknown } | undefined)?.finish_reason;
        return typeof finishReason === 'string' ? finishReason : undefined;
    }
}
