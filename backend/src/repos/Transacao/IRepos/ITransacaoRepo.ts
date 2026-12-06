import type { Transacao } from '../../../domain/Transacao/Entities/Transacao.js';

/**
 * One aggregated row of a user's history: how many of their transações had this exact descricao in this categoria,
 * and when the most recent one was created.
 */
export interface IHistoricoDescricao {
    descricao: string;
    categoriaDomainId: string;
    total: number;
    ultima: Date;
}

/**
 * One aggregated row of the suggestion metrics (F0011): how many transações created in this month had a suggestion from
 * this origem, and in how many of them the saved categoria is the suggested one.
 */
export interface IMetricaSugestaoLinha {
    origem: string;
    ano: number;
    mes: number;
    sugestoes: number;
    aceites: number;
}

export default interface ITransacaoRepo {
    save(transacao: Transacao): Promise<Transacao>;
    update(transacao: Transacao): Promise<Transacao>;
    delete(transacaoId: string): Promise<void>;
    findById(transacaoId: string): Promise<Transacao | null>;
    findAll(userId: string): Promise<Transacao[]>;
    /** History of the user's transações grouped by (descricao, categoria), without the "Pagamento X" records. */
    findHistoricoDescricoes(userDomainId: string): Promise<IHistoricoDescricao[]>;
    /**
     * Transações with a suggestion created since `desde`, grouped by (origem, ano, mes of created_at), without the
     * "Pagamento X" records. Without userDomainId (Admin) every user is counted.
     */
    findMetricasSugestao(userDomainId: string | undefined, desde: Date): Promise<IMetricaSugestaoLinha[]>;
}
