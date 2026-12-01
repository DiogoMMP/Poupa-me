import { Service, Inject } from 'typedi';
import config from '../../config/index.js';
import { Result } from '../../core/logic/Result.js';
import { Guard } from '../../core/logic/Guard.js';
import type ICategoriaRepo from '../../repos/Categoria/ICategoriaRepo.js';
import type IGrupoCategoriaRepo from '../../repos/GrupoCategoria/IGrupoCategoriaRepo.js';
import type ITransacaoRepo from '../../repos/Transacao/IRepos/ITransacaoRepo.js';
import type { IMetricaSugestaoLinha } from '../../repos/Transacao/IRepos/ITransacaoRepo.js';
import type IIACategorizacaoService from './IIACategorizacaoService.js';
import type { ISugestaoCategoriaDTO } from '../../dto/ISugestaoCategoriaDTO.js';
import type { IContagemSugestaoDTO, IMetricasSugestaoDTO } from '../../dto/IMetricasSugestaoDTO.js';
import { ORIGENS_SUGESTAO } from '../../domain/Transacao/ValueObjects/OrigemSugestao.js';
import type { Categoria } from '../../domain/Categoria/Entities/Categoria.js';
import { CategoriaMap } from '../../mappers/CategoriaMap.js';
import { normalizarDescricao } from '../../utils/normalizarDescricao.js';
import type ILlmClient from '../../infra/llm/ILlmClient.js';
import type ICategorizadorSpaceClient from '../../infra/categorizador/ICategorizadorSpaceClient.js';

/** How the LLM prompt names the movimento, so that an Entrada form is not described as a despesa. */
export function nomeDoMovimento(tipo?: 'Entrada' | 'Saída'): string {
    if (tipo === 'Entrada') return 'receita';
    if (tipo === 'Saída') return 'despesa';
    return 'transação';
}

/**
 * Maps the LLM answer to a candidata: the first integer in the answer, when it is between 1 and the number of
 * candidatas, is the position in the numbered list; otherwise the answer is compared by nome, both sides with
 * normalizarDescricao. Anything else is null, so the suggestion is always an existing candidata or none.
 */
export function interpretarRespostaLlm(resposta: string, candidatas: Categoria[]): Categoria | null {
    const numero = resposta.match(/\d+/);
    if (numero) {
        const n = Number(numero[0]);
        if (n >= 1 && n <= candidatas.length) return candidatas[n - 1] ?? null;
    }

    const normalizada = normalizarDescricao(resposta);
    if (!normalizada) return null;
    return candidatas.find(c => normalizarDescricao(c.nome.value) === normalizada) ?? null;
}

/** First instant counted by the suggestion metrics: day 1, 00:00 (server time), of the month 11 months before `agora`. */
export function inicioDasMetricas(agora: Date): Date {
    return new Date(agora.getFullYear(), agora.getMonth() - 11, 1);
}

function contagem(sugestoes: number, aceites: number): IContagemSugestaoDTO {
    return { sugestoes, aceites, taxaAcerto: sugestoes > 0 ? aceites / sugestoes : null };
}

/**
 * Aggregates the metric rows of the last 12 months (F0011): always the 3 origens in their order and the 12 months from
 * the oldest to the current one, with zeros where there is no data. Rows with an unknown origem, or outside the 12
 * months, are ignored, so the total is the sum of both porOrigem and porMes.
 */
export function agregarMetricas(linhas: IMetricaSugestaoLinha[], agora: Date): IMetricasSugestaoDTO {
    const desde = inicioDasMetricas(agora);
    const meses = Array.from({ length: 12 }, (_, i) => {
        const inicio = new Date(desde.getFullYear(), desde.getMonth() + i, 1);
        return { ano: inicio.getFullYear(), mes: inicio.getMonth() + 1, sugestoes: 0, aceites: 0 };
    });
    const origens = new Map(ORIGENS_SUGESTAO.map(origem => [origem as string, { sugestoes: 0, aceites: 0 }]));

    for (const linha of linhas) {
        const daOrigem = origens.get(linha.origem);
        const doMes = meses.find(m => m.ano === linha.ano && m.mes === linha.mes);
        if (!daOrigem || !doMes) continue;
        daOrigem.sugestoes += linha.sugestoes;
        daOrigem.aceites += linha.aceites;
        doMes.sugestoes += linha.sugestoes;
        doMes.aceites += linha.aceites;
    }

    const porOrigem = ORIGENS_SUGESTAO.map(origem => {
        const { sugestoes, aceites } = origens.get(origem) ?? { sugestoes: 0, aceites: 0 };
        return { origem, ...contagem(sugestoes, aceites) };
    });
    const totalSugestoes = porOrigem.reduce((soma, o) => soma + o.sugestoes, 0);
    const totalAceites = porOrigem.reduce((soma, o) => soma + o.aceites, 0);

    return {
        desde: `${desde.getFullYear()}-${String(desde.getMonth() + 1).padStart(2, '0')}-01`,
        total: contagem(totalSugestoes, totalAceites),
        porOrigem,
        porMes: meses.map(({ ano, mes, sugestoes, aceites }) => ({ ano, mes, ...contagem(sugestoes, aceites) }))
    };
}

/**
 * Suggests a categoria for a transação description in layers, stopping at the first accepted answer (F0009):
 * 1. the user's own history (same normalized descricao);
 * 2. the categorizador Space, when configured and confident enough;
 * 3. the LLM, through an OpenAI-compatible API (Groq by default, F0011).
 * Every layer only chooses among the same candidatas: active categorias that fit the tipo, without the categorias with
 * a papel, which only the system assigns. The categorias named in IA_CATEGORIAS_ULTIMO_RECURSO are candidatas too, but
 * an answer in one of them is only returned when no layer has another answer.
 */
@Service()
export default class AICategorizationService implements IIACategorizacaoService {
    constructor(
        @Inject('CategoriaRepo') private categoriaRepo: ICategoriaRepo,
        @Inject('GrupoCategoriaRepo') private grupoCategoriaRepo: IGrupoCategoriaRepo,
        @Inject('TransacaoRepo') private transacaoRepo: ITransacaoRepo,
        @Inject('LlmClient') private llmClient: ILlmClient,
        @Inject('CategorizadorSpaceClient') private spaceClient: ICategorizadorSpaceClient,
        @Inject('logger') private logger: { error: (...args: unknown[]) => void, info: (...args: unknown[]) => void }
    ) {}

    /**
     * Suggests a categoria for a given transaction description. When no layer has a suggestion the result is ok with
     * null (no suggestion is a normal outcome, not an error); it fails only on invalid input or an unexpected error.
     */
    public async suggestCategory(description: string, userId: string, tipo?: 'Entrada' | 'Saída'): Promise<Result<ISugestaoCategoriaDTO | null>> {
        try {
            // 1. Logic Guard
            const guardResult = Guard.againstNullOrUndefined(description, 'description');
            if (!guardResult.succeeded) {
                return Result.fail<ISugestaoCategoriaDTO | null>(guardResult.message || 'Descrição inválida');
            }

            // 2. Candidatas, computed once for all layers
            const candidatas = await this.calcularCandidatas(tipo);
            if (candidatas.length === 0) {
                return Result.ok<ISugestaoCategoriaDTO | null>(null);
            }

            // Layers 1 and 2 work on the normalized descricao; when nothing is left of it, only the LLM is asked
            const normalizada = normalizarDescricao(description);

            // Answers in a categoria de último recurso, kept until no layer has another answer
            let historicoUltimo: Categoria | null = null;
            let modeloAbaixo: { categoria: Categoria; confianca: number } | null = null;
            let modeloUltimo: { categoria: Categoria; confianca: number } | null = null;
            let llmUltimo: Categoria | null = null;

            // 3. Layer 1: the user's own history
            if (normalizada) {
                const { preferida, ultimoRecurso } = await this.sugerirPeloHistorico(normalizada, userId, candidatas);
                if (preferida) {
                    return Result.ok<ISugestaoCategoriaDTO | null>({ categoria: CategoriaMap.toDTO(preferida), origem: 'historico', confianca: null });
                }
                historicoUltimo = ultimoRecurso;
            }

            // 4. Layer 2: the categorizador Space; below the threshold it is kept as a fallback for the LLM
            if (normalizada && this.spaceClient.disponivel) {
                const previsao = await this.spaceClient.predict(description, candidatas.map(c => c.id.toString()));
                const categoria = previsao ? candidatas.find(c => c.id.toString() === previsao.categoriaId) : undefined;
                if (previsao && categoria) {
                    if (this.ehUltimoRecurso(categoria)) {
                        modeloUltimo = { categoria, confianca: previsao.confianca };
                    } else if (previsao.confianca >= config.ai.limiarConfianca) {
                        return Result.ok<ISugestaoCategoriaDTO | null>({ categoria: CategoriaMap.toDTO(categoria), origem: 'modelo', confianca: previsao.confianca });
                    } else {
                        modeloAbaixo = { categoria, confianca: previsao.confianca };
                    }
                }
            }

            // 5. Layer 3: the LLM
            const doLlm = await this.sugerirPeloLlm(description, candidatas, tipo);
            if (doLlm && !this.ehUltimoRecurso(doLlm)) {
                return Result.ok<ISugestaoCategoriaDTO | null>({ categoria: CategoriaMap.toDTO(doLlm), origem: 'llm', confianca: null });
            }
            if (doLlm) {
                llmUltimo = doLlm;
            }

            // 6. Fallbacks: a normal answer below the threshold, then the último recurso answers (LLM, model, history)
            if (modeloAbaixo) {
                return Result.ok<ISugestaoCategoriaDTO | null>({ categoria: CategoriaMap.toDTO(modeloAbaixo.categoria), origem: 'modelo', confianca: modeloAbaixo.confianca });
            }
            if (llmUltimo) {
                return Result.ok<ISugestaoCategoriaDTO | null>({ categoria: CategoriaMap.toDTO(llmUltimo), origem: 'llm', confianca: null });
            }
            if (modeloUltimo) {
                return Result.ok<ISugestaoCategoriaDTO | null>({ categoria: CategoriaMap.toDTO(modeloUltimo.categoria), origem: 'modelo', confianca: modeloUltimo.confianca });
            }
            if (historicoUltimo) {
                return Result.ok<ISugestaoCategoriaDTO | null>({ categoria: CategoriaMap.toDTO(historicoUltimo), origem: 'historico', confianca: null });
            }

            // No layer had a suggestion: the form simply stays without one
            return Result.ok<ISugestaoCategoriaDTO | null>(null);
        } catch (e) {
            this.logger.error('AICategorizationService error: %o', e);
            return Result.fail<ISugestaoCategoriaDTO | null>('AI_SERVICE_UNAVAILABLE');
        }
    }

    /**
     * Accuracy of the suggestion over the last 12 months (F0011): suggestions made, accepted and the rate, in total, per
     * origem and per month.
     * @param userId - The user whose transações are counted; undefined (Admin) counts every user.
     */
    public async obterMetricas(userId: string | undefined): Promise<Result<IMetricasSugestaoDTO>> {
        try {
            const agora = new Date();
            const linhas = await this.transacaoRepo.findMetricasSugestao(userId, inicioDasMetricas(agora));
            return Result.ok<IMetricasSugestaoDTO>(agregarMetricas(linhas, agora));
        } catch (e) {
            this.logger.error('AICategorizationService: erro ao calcular as métricas da sugestão: %o', e);
            return Result.fail<IMetricasSugestaoDTO>('Erro ao calcular as métricas da sugestão');
        }
    }

    /**
     * Active categorias the suggestion may return for the tipo. A categoria fits the tipo when it has no group or its
     * group's tipo is that tipo or "Ambos" (same rule as the frontend selects, F0008); one whose group is not active is
     * treated as without group, as GET /categoria does. Without tipo every categoria without a papel is a candidata.
     */
    private async calcularCandidatas(tipo?: 'Entrada' | 'Saída'): Promise<Categoria[]> {
        const [categorias, grupos] = await Promise.all([
            this.categoriaRepo.findAll(),
            this.grupoCategoriaRepo.findAll()
        ]);
        const tipoPorGrupo = new Map(grupos.map(g => [g.id.toString(), g.tipo.value]));

        return categorias.filter(c => {
            if (c.papel) return false;
            if (!tipo) return true;
            const tipoGrupo = c.grupoId ? tipoPorGrupo.get(c.grupoId.toString()) : undefined;
            return !tipoGrupo || tipoGrupo === tipo || tipoGrupo === 'Ambos';
        });
    }

    /**
     * Whether the categoria is named in IA_CATEGORIAS_ULTIMO_RECURSO, compared with normalizarDescricao. Read from the
     * config on every call, so that tests can change it.
     */
    private ehUltimoRecurso(categoria: Categoria): boolean {
        const ultimoRecurso = new Set(config.ai.categoriasUltimoRecurso.map(normalizarDescricao));
        return ultimoRecurso.has(normalizarDescricao(categoria.nome.value));
    }

    /**
     * Layer 1: among the user's past transações with the same normalized descricao in a candidata, the categoria used
     * most often; ties go to the most recently used one. The winner is computed separately among the normal categorias
     * (preferida) and among the categorias de último recurso (ultimoRecurso). Errors move on to the next layer.
     */
    private async sugerirPeloHistorico(normalizada: string, userId: string, candidatas: Categoria[]): Promise<{ preferida: Categoria | null; ultimoRecurso: Categoria | null }> {
        try {
            const candidataPorId = new Map(candidatas.map(c => [c.id.toString(), c]));
            const porCategoria = new Map<string, { total: number; ultima: number }>();

            const historico = await this.transacaoRepo.findHistoricoDescricoes(userId);
            for (const linha of historico) {
                if (!candidataPorId.has(linha.categoriaDomainId)) continue;
                if (normalizarDescricao(linha.descricao) !== normalizada) continue;
                const acumulado = porCategoria.get(linha.categoriaDomainId) ?? { total: 0, ultima: 0 };
                acumulado.total += linha.total;
                acumulado.ultima = Math.max(acumulado.ultima, linha.ultima.getTime());
                porCategoria.set(linha.categoriaDomainId, acumulado);
            }

            const vencedoras: Record<'preferida' | 'ultimoRecurso', { categoria: Categoria; total: number; ultima: number } | null> = {
                preferida: null,
                ultimoRecurso: null
            };
            for (const [id, { total, ultima }] of porCategoria) {
                const categoria = candidataPorId.get(id);
                if (!categoria) continue;
                const grupo = this.ehUltimoRecurso(categoria) ? 'ultimoRecurso' : 'preferida';
                const melhor = vencedoras[grupo];
                if (!melhor || total > melhor.total || (total === melhor.total && ultima > melhor.ultima)) {
                    vencedoras[grupo] = { categoria, total, ultima };
                }
            }

            return { preferida: vencedoras.preferida?.categoria ?? null, ultimoRecurso: vencedoras.ultimoRecurso?.categoria ?? null };
        } catch (e) {
            this.logger.error('AICategorizationService: histórico indisponível: %o', e);
            return { preferida: null, ultimoRecurso: null };
        }
    }

    /**
     * Layer 3: asks the LLM to pick one of the candidatas by its number in the list (a nome is accepted as a fallback,
     * interpretarRespostaLlm). An answer that is not a candidata is rejected. Errors move on (the caller may still fall
     * back to a low-confidence model answer).
     */
    private async sugerirPeloLlm(description: string, candidatas: Categoria[], tipo?: 'Entrada' | 'Saída'): Promise<Categoria | null> {
        if (!this.llmClient.disponivel) return null;
        try {
            const suggestion = await this.pedirAoLlm(
                description,
                candidatas.map(c => c.nome.value),
                tipo,
                candidatas.filter(c => this.ehUltimoRecurso(c)).map(c => c.nome.value)
            );
            if (!suggestion) return null;

            this.logger.info(`Sugestão da IA para "${description}": ${suggestion.trim()}`);

            const suggestedCategory = interpretarRespostaLlm(suggestion, candidatas);
            if (!suggestedCategory) {
                this.logger.info(`Sugestão da IA rejeitada (não corresponde a nenhuma categoria candidata): ${suggestion.trim()}`);
                return null;
            }
            return suggestedCategory;
        } catch (e) {
            this.logger.error('AICategorizationService: LLM indisponível: %o', e);
            return null;
        }
    }

    /**
     * The LLM call. Protected so that tests can replace it without reaching the network.
     * @returns The raw answer of the model, or undefined when it answered nothing or the call failed.
     */
    protected async pedirAoLlm(description: string, labels: string[], tipo?: 'Entrada' | 'Saída', ultimoRecurso: string[] = []): Promise<string | undefined> {
        if (!this.llmClient.disponivel) return undefined;
        const movimento = nomeDoMovimento(tipo);
        const linhasSistema = [
            'Tu és o motor de IA da app "Poupa-me".',
            `O teu objetivo é ler a descrição de uma ${movimento} e escolher a melhor categoria da lista.`,
            'Categorias disponíveis:',
            ...labels.map((label, i) => `${i + 1}. ${label}`),
            ...(ultimoRecurso.length > 0
                ? [`Usa ${ultimoRecurso.map(nome => `"${nome}"`).join(', ')} apenas em último caso, se nenhuma das outras categorias for adequada.`]
                : []),
            'Responde APENAS com o número da categoria escolhida, sem mais texto.'
        ];
        const resposta = await this.llmClient.completar([
            {
                role: "system",
                content: linhasSistema.join('\n')
            },
            {
                role: "user",
                content: `A ${movimento} é: "${description}"`
            },
        ], config.ai.llm.categorizacao);

        return resposta ?? undefined;
    }
}
