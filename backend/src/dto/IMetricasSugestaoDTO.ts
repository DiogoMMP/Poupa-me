import type {OrigemSugestaoType} from '../domain/Transacao/ValueObjects/OrigemSugestao.js';

/**
 * How many suggestions were made and how many were accepted (the saved categoria is the suggested one).
 */
export interface IContagemSugestaoDTO {
    sugestoes: number;
    aceites: number;
    /** aceites / sugestoes, between 0 and 1; null when there are no sugestoes. */
    taxaAcerto: number | null;
}

/**
 * Response of GET /ia-categorizacao/metricas (F0011): accuracy of the categoria suggestion over the last 12 months.
 */
export interface IMetricasSugestaoDTO {
    /** First day counted (AAAA-MM-DD): day 1 of the month 11 months before the current one. */
    desde: string;
    total: IContagemSugestaoDTO;
    /** Always the 3 origens, in the order historico, semelhante, llm. */
    porOrigem: Array<{ origem: OrigemSugestaoType } & IContagemSugestaoDTO>;
    /** Always the 12 months, from the oldest to the current one. */
    porMes: Array<{ ano: number; mes: number } & IContagemSugestaoDTO>;
}
