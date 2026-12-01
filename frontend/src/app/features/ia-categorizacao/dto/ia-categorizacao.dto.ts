import {CategoriasDTO} from '../../categorias/dto/categorias.dto';

/**
 * Camada que sugeriu a categoria: histórico do utilizador, modelo próprio (Space) ou LLM.
 */
export type OrigemSugestao = 'historico' | 'modelo' | 'llm';

/**
 * Resposta do `GET /ia-categorizacao/sugerir`.
 */
export interface SugestaoCategoriaDTO {
  categoria: CategoriasDTO;
  origem: OrigemSugestao;
  /** Confiança do modelo (0–1); só na origem `modelo`. */
  confianca: number | null;
}

/**
 * Sugestão que o form guarda e envia na criação da transação, para registar a categoria sugerida e a sua origem.
 */
export interface SugestaoGuardada {
  categoriaSugeridaId: string;
  origemSugestao: OrigemSugestao;
}

/**
 * Sugestões feitas e aceites (a categoria gravada é a sugerida).
 */
export interface ContagemSugestaoDTO {
  sugestoes: number;
  aceites: number;
  /** aceites / sugestoes, entre 0 e 1; `null` quando não há sugestões. */
  taxaAcerto: number | null;
}

export type MetricaOrigemDTO = { origem: OrigemSugestao } & ContagemSugestaoDTO;

export type MetricaMesDTO = { ano: number; mes: number } & ContagemSugestaoDTO;

/**
 * Resposta do `GET /ia-categorizacao/metricas`: acerto da sugestão nos últimos 12 meses.
 */
export interface MetricasSugestaoDTO {
  /** Primeiro dia contado (AAAA-MM-DD). */
  desde: string;
  total: ContagemSugestaoDTO;
  /** Sempre as 3 origens, pela ordem historico, modelo, llm. */
  porOrigem: MetricaOrigemDTO[];
  /** Sempre os 12 meses, do mais antigo ao atual. */
  porMes: MetricaMesDTO[];
}
