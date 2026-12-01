export interface ILlmMensagem {
    role: 'system' | 'user';
    content: string;
}

export interface ILlmClientOpcoes {
    /** Base URL of an OpenAI-compatible API, without the trailing /chat/completions (Groq by default). */
    baseUrl: string;
    apiKey: string;
    model: string;
    timeoutMs: number;
}

/** Most characters of an error response body that are logged. */
const MAX_CORPO_ERRO = 300;

/**
 * Client of an OpenAI-compatible chat completions API (camada 3 of the categoria suggestion, F0011; Groq by default).
 * Every failure (HTTP error, timeout, network error, malformed or empty answer) resolves to null, so the caller just
 * moves on. The API key and the headers are never logged.
 */
export default class LlmClient {
    constructor(
        private opcoes: ILlmClientOpcoes,
        private logger: { error: (...args: unknown[]) => void }
    ) {}

    /**
     * Asks the model to complete the conversation.
     * @returns The content of the first choice, or null when the call fails or the answer is empty.
     */
    public async completar(messages: ILlmMensagem[], maxTokens: number): Promise<string | null> {
        const controlador = new AbortController();
        const temporizador = setTimeout(() => controlador.abort(), this.opcoes.timeoutMs);
        try {
            const resposta = await fetch(`${this.opcoes.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${this.opcoes.apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ model: this.opcoes.model, messages, max_tokens: maxTokens, temperature: 0 }),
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
                this.logger.error('LlmClient: resposta do LLM sem conteúdo');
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
}
