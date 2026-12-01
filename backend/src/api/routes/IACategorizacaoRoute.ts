import { Router } from 'express';
import { Container } from 'typedi';
import { isAuth } from '../middlewares/index.js';
import type IIACategorizacaoController from '../../controllers/IACategorizacao/IIACategorizacaoController.js';

const route = Router();

export default (app: Router) => {
    app.use('/ia-categorizacao', route);

    const ctrl = Container.get('IACategorizacaoController') as IIACategorizacaoController;

    /**
     * @openapi
     * /ia-categorizacao/sugerir:
     *   get:
     *     tags:
     *       - IACategorizacao
     *     summary: Sugere uma categoria para a descrição de uma transação
     *     description: >
     *       Sugere uma categoria em camadas, parando na primeira resposta aceite: o histórico do utilizador autenticado
     *       (transações com a mesma descrição normalizada), o modelo próprio no Hugging Face Space (se configurado e com
     *       confiança acima do limiar) e, por fim, o LLM. Só são sugeridas categorias ativas que encaixam no tipo e sem
     *       papel; as de último recurso (as listadas em IA_CATEGORIAS_ULTIMO_RECURSO) só são sugeridas quando nenhuma
     *       camada tem outra resposta. Requer autenticação.
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: query
     *         name: description
     *         schema:
     *           type: string
     *         required: true
     *         description: A descrição da transação
     *       - in: query
     *         name: tipo
     *         schema:
     *           type: string
     *           enum: [Entrada, Saída]
     *         required: false
     *         description: Tipo do form. Só ficam as categorias sem grupo ou de grupos desse tipo ou "Ambos". Sem tipo, todas as categorias candidatas.
     *     responses:
     *       200:
     *         description: Categoria sugerida com sucesso
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 categoria:
     *                   type: object
     *                   properties:
     *                     id:
     *                       type: string
     *                     nome:
     *                       type: string
     *                     icon:
     *                       type: string
     *                     grupoId:
     *                       type: string
     *                       nullable: true
     *                     ordem:
     *                       type: integer
     *                     papel:
     *                       type: string
     *                       nullable: true
     *                 origem:
     *                   type: string
     *                   enum: [historico, modelo, llm]
     *                   description: Camada que sugeriu a categoria
     *                 confianca:
     *                   type: number
     *                   nullable: true
     *                   description: Confiança do modelo (0–1); só na origem "modelo"
     *             example:
     *               categoria:
     *                 id: "CAT00000000003"
     *                 nome: "Supermercado"
     *                 icon: "🛒"
     *                 grupoId: "GCT00000000001"
     *                 ordem: 1
     *                 papel: null
     *               origem: "historico"
     *               confianca: null
     *       204:
     *         description: Nenhuma camada tem sugestão para esta descrição (o form fica sem sugestão)
     *       400:
     *         description: Pedido inválido - Descrição em falta ou tipo inválido
     *       401:
     *         description: Não autenticado
     *       500:
     *         description: Erro inesperado ao calcular a sugestão
     */
    route.get(
        '/sugerir',
        isAuth,
        (req, res, next) => ctrl.sugerirCategoria(req, res, next)
    );

    /**
     * @openapi
     * /ia-categorizacao/metricas:
     *   get:
     *     tags:
     *       - IACategorizacao
     *     summary: Taxa de acerto da sugestão de categoria nos últimos 12 meses
     *     description: >
     *       Conta as transações criadas com sugestão automática desde o dia 1 do mês 11 meses antes do atual (sem os
     *       registos "Pagamento X"). Uma sugestão é aceite quando a categoria gravada é a sugerida. Um User vê só as
     *       suas transações; um Admin vê as de todos os utilizadores. "porOrigem" tem sempre as 3 origens e "porMes"
     *       sempre os 12 meses, do mais antigo ao atual, com zeros quando não há dados. Requer autenticação.
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: Métricas da sugestão
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 desde:
     *                   type: string
     *                   format: date
     *                   description: Primeiro dia contado (AAAA-MM-DD)
     *                 total:
     *                   $ref: '#/components/schemas/ContagemSugestao'
     *                 porOrigem:
     *                   type: array
     *                   items:
     *                     allOf:
     *                       - type: object
     *                         properties:
     *                           origem:
     *                             type: string
     *                             enum: [historico, modelo, llm]
     *                       - $ref: '#/components/schemas/ContagemSugestao'
     *                 porMes:
     *                   type: array
     *                   items:
     *                     allOf:
     *                       - type: object
     *                         properties:
     *                           ano:
     *                             type: integer
     *                           mes:
     *                             type: integer
     *                             description: 1 a 12
     *                       - $ref: '#/components/schemas/ContagemSugestao'
     *             example:
     *               desde: "2025-12-01"
     *               total: { sugestoes: 40, aceites: 30, taxaAcerto: 0.75 }
     *               porOrigem:
     *                 - { origem: "historico", sugestoes: 25, aceites: 23, taxaAcerto: 0.92 }
     *                 - { origem: "modelo", sugestoes: 0, aceites: 0, taxaAcerto: null }
     *                 - { origem: "llm", sugestoes: 15, aceites: 7, taxaAcerto: 0.4667 }
     *               porMes:
     *                 - { ano: 2025, mes: 12, sugestoes: 0, aceites: 0, taxaAcerto: null }
     *                 - { ano: 2026, mes: 1, sugestoes: 4, aceites: 3, taxaAcerto: 0.75 }
     *       401:
     *         description: Não autenticado
     *       500:
     *         description: Erro ao calcular as métricas da sugestão
     * components:
     *   schemas:
     *     ContagemSugestao:
     *       type: object
     *       properties:
     *         sugestoes:
     *           type: integer
     *           description: Transações criadas com sugestão
     *         aceites:
     *           type: integer
     *           description: Transações cuja categoria gravada é a sugerida
     *         taxaAcerto:
     *           type: number
     *           nullable: true
     *           description: aceites / sugestoes (0–1); null quando não há sugestões
     */
    route.get(
        '/metricas',
        isAuth,
        (req, res, next) => ctrl.obterMetricas(req, res, next)
    );
};
