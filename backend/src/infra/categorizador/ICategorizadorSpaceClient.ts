/**
 * A prediction of the categorizador Space, already validated against the candidate categorias.
 */
export interface IPrevisaoCategorizador {
    categoriaId: string;
    confianca: number;
}

export default interface ICategorizadorSpaceClient {
    /** False when there is no HF_SPACE_ID: the caller skips the model layer. */
    readonly disponivel: boolean;
    predict(descricao: string, candidatas: string[]): Promise<IPrevisaoCategorizador | null>;
}
