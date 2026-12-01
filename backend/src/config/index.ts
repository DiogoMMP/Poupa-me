import dotenv from 'dotenv';

// Set the NODE_ENV to 'development' by default
process.env.NODE_ENV = process.env.NODE_ENV || 'development';

const envFound = dotenv.config();

if (envFound.error) {
    if (process.env.NODE_ENV === 'development') {
        throw new Error("⚠️  Couldn't find .env file  ⚠️");
    } else {
        console.info("ℹ️  No .env file found, using system environment variables.");
    }
}

function textoOpcional(valor: string | undefined): string | undefined {
    if (valor === undefined || valor.trim().length === 0) return undefined;
    return valor.trim();
}

function booleanoOpcional(valor: string | undefined): boolean | undefined {
    const normalizado = valor?.trim().toLowerCase();
    if (normalizado === 'true') return true;
    if (normalizado === 'false') return false;
    return undefined;
}

export default {
    port: parseInt(process.env.PORT || '10000', 10),

    postgresURL: process.env.POSTGRES_URL || process.env.DATABASE_URL,

    logs: {
        level: process.env.LOG_LEVEL || 'info',
    },
    api: {
        prefix: '/api',
    },

    repos: {
        user: {
            name: 'UserRepo',
            path: '../repos/User/UserRepo.js'
        },

        categoria: {
            name: 'CategoriaRepo',
            path: '../repos/Categoria/CategoriaRepo.js'
        },

        grupoCategoria: {
            name: 'GrupoCategoriaRepo',
            path: '../repos/GrupoCategoria/GrupoCategoriaRepo.js'
        },

        transacao: {
            name: 'TransacaoRepo',
            path: '../repos/Transacao/TransacaoRepo.js'
        },

        transacaoContaQuery: {
            name: 'TransacaoContaQueryRepo',
            path: '../repos/Transacao/TransacaoContaQueryRepo.js'
        },

        transacaoCartaoQuery: {
            name: 'TransacaoCartaoQueryRepo',
            path: '../repos/Transacao/TransacaoCartaoQueryRepo.js'
        },

        transacaoPagarCartao: {
            name: 'TransacaoPagarCartaoRepo',
            path: '../repos/Transacao/TransacaoPagarCartaoRepo.js'
        },

        transacaoDespesasRecorrentes: {
            name: 'TransacaoDespesasRecorrentesRepo',
            path: '../repos/Transacao/TransacaoDespesasRecorrentesRepo.js'
        },

        conta: {
            name: 'ContaRepo',
            path: '../repos/Conta/ContaRepo.js'
        },

        cartao: {
            name: 'CartaoCreditoRepo',
            path: '../repos/CartaoCredito/CartaoCreditoRepo.js'
        },

        banco: {
            name: 'BancoRepo',
            path: '../repos/Banco/BancoRepo.js'
        },

        despesaRecorrente: {
            name: 'DespesaRecorrenteRepo',
            path: '../repos/DespesaRecorrente/DespesaRecorrenteRepo.js'
        },
        despesaRecorrenteQuery: {
            name: 'DespesaRecorrenteQueryRepo',
            path: '../repos/DespesaRecorrente/DespesaRecorrenteQueryRepo.js'
        },
        unidadeDeTrabalho: {
            name: 'UnidadeDeTrabalho',
            path: '../repos/Shared/UnidadeDeTrabalho.js'
        }
    },

    infra: {
        llmClient: { name: 'LlmClient', path: '../infra/llm/LlmClient.js' },
        categorizadorSpaceClient: { name: 'CategorizadorSpaceClient', path: '../infra/categorizador/CategorizadorSpaceClient.js' }
    },

    ai: {
        // Token Hugging Face, só para o Space (camada 2).
        hfToken: process.env.HF_TOKEN,
        // LLM (F0011/F0012): ligação partilhada a uma API compatível com a da OpenAI (Groq por omissão); sem LLM_API_KEY o LLM é saltado. Cada uso tem o seu modelo e parâmetros (LLM_<USO>_*); REASONING_EFFORT e INCLUDE_REASONING vazios = não enviados (modelos sem raciocínio).
        llm: {
            baseUrl: process.env.LLM_BASE_URL ?? 'https://api.groq.com/openai/v1',
            apiKey: process.env.LLM_API_KEY,
            timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000),
            categorizacao: {
                model: process.env.LLM_CATEGORIZACAO_MODEL ?? 'openai/gpt-oss-20b',
                maxTokens: Number(process.env.LLM_CATEGORIZACAO_MAX_TOKENS ?? 400),
                reasoningEffort: textoOpcional(process.env.LLM_CATEGORIZACAO_REASONING_EFFORT ?? 'low'),
                includeReasoning: booleanoOpcional(process.env.LLM_CATEGORIZACAO_INCLUDE_REASONING ?? 'false'),
            },
        },
        // Categorizador Space (camada 2 da sugestão, F0009): id "owner/nome" ou URL; sem ele a camada é saltada.
        spaceId: process.env.HF_SPACE_ID,
        spaceTimeoutMs: Number(process.env.IA_SPACE_TIMEOUT_MS ?? 8000),
        limiarConfianca: Number(process.env.IA_LIMIAR_CONFIANCA ?? 0.6),
        // Categorias de último recurso: só sugeridas quando nenhuma camada tem outra resposta, e o LLM é instruído a usá-las
        // só em último caso (comparação sem maiúsculas, acentos nem pontuação). Só vêm do ambiente: sem a variável, nenhuma.
        categoriasUltimoRecurso: (process.env.IA_CATEGORIAS_ULTIMO_RECURSO ?? '')
            .split(',')
            .map(nome => nome.trim())
            .filter(nome => nome.length > 0),
    },

    services: {
        auth: {
            name: 'AuthService',
            path: '../services/Auth/AuthService.js'
        },

        categoria: {
            name: 'CategoriaService',
            path: '../services/Categoria/CategoriaService.js'
        },

        grupoCategoria: {
            name: 'GrupoCategoriaService',
            path: '../services/GrupoCategoria/GrupoCategoriaService.js'
        },

        transacao: {
            name: 'TransacaoService',
            path: '../services/Transacao/TransacaoService.js'
        },

        transacaoContaQuery: {
            name: 'TransacaoContaQueryService',
            path: '../services/Transacao/TransacaoContaQueryService.js'
        },

        transacaoCartaoQuery: {
            name: 'TransacaoCartaoQueryService',
            path: '../services/Transacao/TransacaoCartaoQueryService.js'
        },

        transacaoDespesasRecorrentes: {
            name: 'TransacaoDespesasRecorrentesService',
            path: '../services/Transacao/TransacaoDespesasRecorrentesService.js'
        },

        conta: {
            name: 'ContaService',
            path: '../services/Conta/ContaService.js'
        },

        cartao: {
            name: 'CartaoCreditoService',
            path: '../services/CartaoCredito/CartaoCreditoService.js'
        },

        banco: {
            name: 'BancoService',
            path: '../services/Banco/BancoService.js'
        },

        despesaRecorrente: {
            name: 'DespesaRecorrenteService',
            path: '../services/DespesaRecorrente/DespesaRecorrenteService.js'
        },
        despesaRecorrenteProcessador: {
            name: 'DespesaRecorrenteProcessadorService',
            path: '../services/DespesaRecorrente/DespesaRecorrenteProcessadorService.js'
        },

        iaCategorizacao: {
            name: 'IACategorizacaoService',
            path: '../services/IACategorizacao/IACategorizacaoService.js'
        },

        estatisticas: {
            name: 'EstatisticasService',
            path: '../services/Estatisticas/EstatisticasService.js'
        }
    },

    controllers: {
        auth: {
            name: 'AuthController',
            path: '../controllers/Auth/AuthController.js'
        },

        categoria: {
            name: 'CategoriaController',
            path: '../controllers/Categoria/CategoriaController.js'
        },

        grupoCategoria: {
            name: 'GrupoCategoriaController',
            path: '../controllers/GrupoCategoria/GrupoCategoriaController.js'
        },

        transacao: {
            name: 'TransacaoController',
            path: '../controllers/Transacao/TransacaoController.js'
        },

        transacaoContaQuery: {
            name: 'TransacaoContaQueryController',
            path: '../controllers/Transacao/TransacaoContaQueryController.js'
        },

        transacaoCartaoQuery: {
            name: 'TransacaoCartaoQueryController',
            path: '../controllers/Transacao/TransacaoCartaoQueryController.js'
        },

        conta: {
            name: 'ContaController',
            path: '../controllers/Conta/ContaController.js'
        },

        cartao: {
            name: 'CartaoCreditoController',
            path: '../controllers/CartaoCredito/CartaoCreditoController.js'
        },

        banco: {
            name: 'BancoController',
            path: '../controllers/Banco/BancoController.js'
        },

        despesaRecorrente: {
            name: 'DespesaRecorrenteController',
            path: '../controllers/DespesaRecorrente/DespesaRecorrenteController.js'
        },
        despesaRecorrenteProcessador: {
            name: 'DespesaRecorrenteProcessadorController',
            path: '../controllers/DespesaRecorrente/DespesaRecorrenteProcessadorController.js'
        },

        iaCategorizacao: {
            name: 'IACategorizacaoController',
            path: '../controllers/IACategorizacao/IACategorizacaoController.js'
        },

        estatisticas: {
            name: 'EstatisticasController',
            path: '../controllers/Estatisticas/EstatisticasController.js'
        }
    },


};
