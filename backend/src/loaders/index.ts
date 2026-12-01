import expressLoader from './express.js';
import dependencyInjectorLoader from './dependencyInjector.js';
import createTypeOrmDataSource from './typeorm.js';
import Logger from './logger.js';
import type {Application} from 'express';

import config from '../config/index.js';

export default async ({expressApp}: { expressApp: Application }) => {
    Logger.info('✌️ Postgres DB loaded and connected!');

    const dataSource = await createTypeOrmDataSource();

    const authController = {
        name: config.controllers.auth.name,
        path: config.controllers.auth.path
    };

    const userRepo = {
        name: config.repos.user.name,
        path: config.repos.user.path
    };

    const authService = {
        name: config.services.auth.name,
        path: config.services.auth.path
    };



    const categoriaController = {
        name: config.controllers.categoria.name,
        path: config.controllers.categoria.path
    };

    const categoriaRepo = {
        name: config.repos.categoria.name,
        path: config.repos.categoria.path
    };

    const categoriaService = {
        name: config.services.categoria.name,
        path: config.services.categoria.path
    };

    const grupoCategoriaController = {
        name: config.controllers.grupoCategoria.name,
        path: config.controllers.grupoCategoria.path
    };

    const grupoCategoriaRepo = {
        name: config.repos.grupoCategoria.name,
        path: config.repos.grupoCategoria.path
    };

    const grupoCategoriaService = {
        name: config.services.grupoCategoria.name,
        path: config.services.grupoCategoria.path
    };




    const transacaoRepo = {
        name: config.repos.transacao.name,
        path: config.repos.transacao.path
    };

    const transacaoContaQueryRepo = {
        name: config.repos.transacaoContaQuery.name,
        path: config.repos.transacaoContaQuery.path
    };

    const transacaoCartaoQueryRepo = {
        name: config.repos.transacaoCartaoQuery.name,
        path: config.repos.transacaoCartaoQuery.path
    };

    const transacaoPagarCartaoRepo = {
        name: config.repos.transacaoPagarCartao.name,
        path: config.repos.transacaoPagarCartao.path
    };

    const transacaoDespesasRecorrentesRepo = {
        name: config.repos.transacaoDespesasRecorrentes.name,
        path: config.repos.transacaoDespesasRecorrentes.path
    };

    const transacaoService = {
        name: config.services.transacao.name,
        path: config.services.transacao.path
    };

    const transacaoContaQueryService = {
        name: config.services.transacaoContaQuery.name,
        path: config.services.transacaoContaQuery.path
    };

    const transacaoCartaoQueryService = {
        name: config.services.transacaoCartaoQuery.name,
        path: config.services.transacaoCartaoQuery.path
    };

    const transacaoDespesasRecorrentesService = {
        name: config.services.transacaoDespesasRecorrentes.name,
        path: config.services.transacaoDespesasRecorrentes.path
    };

    const transacaoController = {
        name: config.controllers.transacao.name,
        path: config.controllers.transacao.path
    };

    const transacaoContaQueryController = {
        name: config.controllers.transacaoContaQuery.name,
        path: config.controllers.transacaoContaQuery.path
    };

    const transacaoCartaoQueryController = {
        name: config.controllers.transacaoCartaoQuery.name,
        path: config.controllers.transacaoCartaoQuery.path
    };



    const contaController = {
        name: config.controllers.conta.name,
        path: config.controllers.conta.path
    };

    const contaService = {
        name: config.services.conta.name,
        path: config.services.conta.path
    };

    const contaRepo = {
        name: config.repos.conta.name,
        path: config.repos.conta.path
    };



    const cartaoController = {
        name: config.controllers.cartao.name,
        path: config.controllers.cartao.path
    };

    const cartaoService = {
        name: config.services.cartao.name,
        path: config.services.cartao.path
    };

    const cartaoRepo = {
        name: config.repos.cartao.name,
        path: config.repos.cartao.path
    };


    const bancoController = {
        name: config.controllers.banco.name,
        path: config.controllers.banco.path
    };

    const bancoService = {
        name: config.services.banco.name,
        path: config.services.banco.path
    };

    const bancoRepo = {
        name: config.repos.banco.name,
        path: config.repos.banco.path
    };


    const despesaRecorrenteController = {
        name: config.controllers.despesaRecorrente.name,
        path: config.controllers.despesaRecorrente.path
    };

    const despesaRecorrenteProcessadorController = {
        name: config.controllers.despesaRecorrenteProcessador.name,
        path: config.controllers.despesaRecorrenteProcessador.path
    };

    const despesaRecorrenteService = {
        name: config.services.despesaRecorrente.name,
        path: config.services.despesaRecorrente.path
    };

    const despesaRecorrenteProcessadorService = {
        name: config.services.despesaRecorrenteProcessador.name,
        path: config.services.despesaRecorrenteProcessador.path
    };

    const despesaRecorrenteRepo = {
        name: config.repos.despesaRecorrente.name,
        path: config.repos.despesaRecorrente.path
    };

    const despesaRecorrenteQueryRepo = {
        name: config.repos.despesaRecorrenteQuery.name,
        path: config.repos.despesaRecorrenteQuery.path
    };

    const unidadeDeTrabalho = {
        name: config.repos.unidadeDeTrabalho.name,
        path: config.repos.unidadeDeTrabalho.path
    };







    const iaCategorizacaoController = {
        name: config.controllers.iaCategorizacao.name,
        path: config.controllers.iaCategorizacao.path
    };

    const iaCategorizacaoService = {
        name: config.services.iaCategorizacao.name,
        path: config.services.iaCategorizacao.path
    }



    const estatisticasController = {
        name: config.controllers.estatisticas.name,
        path: config.controllers.estatisticas.path
    };

    const estatisticasService = {
        name: config.services.estatisticas.name,
        path: config.services.estatisticas.path
    }

    const llmClient = {
        name: config.infra.llmClient.name,
        path: config.infra.llmClient.path
    };

    const categorizadorSpaceClient = {
        name: config.infra.categorizadorSpaceClient.name,
        path: config.infra.categorizadorSpaceClient.path
    };

    await dependencyInjectorLoader({
        dataSource: dataSource as any,
        schemas: [],
        controllers: [
            authController,
            categoriaController,
            grupoCategoriaController,
            transacaoController,
            transacaoContaQueryController,
            transacaoCartaoQueryController,
            contaController,
            cartaoController,
            bancoController,
            despesaRecorrenteController,
            despesaRecorrenteProcessadorController,
            iaCategorizacaoController,
            estatisticasController
        ],
        repos: [
            userRepo,
            categoriaRepo,
            grupoCategoriaRepo,
            transacaoRepo,
            transacaoContaQueryRepo,
            transacaoCartaoQueryRepo,
            transacaoPagarCartaoRepo,
            transacaoDespesasRecorrentesRepo,
            contaRepo,
            cartaoRepo,
            bancoRepo,
            despesaRecorrenteRepo,
            despesaRecorrenteQueryRepo,
            unidadeDeTrabalho
        ],
        infra: [llmClient, categorizadorSpaceClient],
        services: [
            authService,
            categoriaService,
            grupoCategoriaService,
            transacaoDespesasRecorrentesService,
            transacaoService,
            transacaoContaQueryService,
            transacaoCartaoQueryService,
            contaService,
            cartaoService,
            bancoService,
            despesaRecorrenteService,
            despesaRecorrenteProcessadorService,
            iaCategorizacaoService,
            estatisticasService
        ]
    } as any);
    Logger.info('✌️ Entities, Controllers, Repositories, Services, etc. loaded');

    await expressLoader({app: expressApp});
    Logger.info('✌️ Express loaded');
};
