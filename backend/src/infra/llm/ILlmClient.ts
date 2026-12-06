export interface ILlmMensagem {
    role: 'system' | 'user';
    content: string;
}

export interface ILlmPedidoOpcoes {
    model: string;
    maxTokens: number;
    reasoningEffort?: string;
    includeReasoning?: boolean;
}

export default interface ILlmClient {
    /** False when there is no LLM_API_KEY: the caller skips the LLM. */
    readonly disponivel: boolean;
    completar(messages: ILlmMensagem[], pedido: ILlmPedidoOpcoes): Promise<string | null>;
}
