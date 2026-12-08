import { Service, Inject } from 'typedi';
import type { DataSource, Repository } from 'typeorm';
import type ITransacaoRepo from './IRepos/ITransacaoRepo.js';
import type { IHistoricoDescricao, IMetricaSugestaoLinha } from './IRepos/ITransacaoRepo.js';
import { TransacaoMap } from '../../mappers/TransacaoMap.js';
import { TransacaoEntity } from '../../persistence/entities/TransacaoEntity.js';
import { Transacao } from '../../domain/Transacao/Entities/Transacao.js';
import { CategoriaEntity } from '../../persistence/entities/CategoriaEntity.js';
import { ContaEntity } from '../../persistence/entities/ContaEntity.js';
import { CartaoCreditoEntity } from '../../persistence/entities/CartaoCreditoEntity.js';
import { TransacaoIdHelper } from '../../utils/IDGenerator.js';
import { repositorio } from '../Shared/UnidadeDeTrabalho.js';

/**
 * Repository for managing Transacao entities in the database using TypeORM.
 * Implements the ITransacaoRepo interface for base CRUD operations.
 */
@Service()
export default class TransacaoRepo implements ITransacaoRepo {
    /** Bound to the open unit of work, when there is one (see UnidadeDeTrabalho). */
    private get repo(): Repository<TransacaoEntity> {
        return repositorio(this.dataSource, TransacaoEntity);
    }

    constructor(
        @Inject('dataSource') private dataSource: DataSource,
        @Inject('logger') private logger: { error: (...args: unknown[]) => void }
    ) {}

    /**
     * Saves a new Transacao to the database. Handles mapping from domain to persistence format,
     * resolves foreign key for Categoria, and returns the saved Transacao mapped back to domain.
     * @param transacao - The Transacao domain entity to be saved.
     */
    public async save(transacao: Transacao): Promise<Transacao> {
        try {
            const raw = TransacaoMap.toPersistence(transacao);

            // Resolve categoria FK: accept both 'categoriaId' (camel) and 'categoria_id' (snake) from the mapped raw
            const categoriaRepo = repositorio(this.dataSource, CategoriaEntity);
            const categoriaDomainId = String(raw['categoriaId'] ?? raw['categoria_id'] ?? raw['categoria'] ?? '');
            if (!categoriaDomainId) throw new Error('Categoria id missing for transacao');
            const categoriaRow = await categoriaRepo.findOne({ where: { domainId: categoriaDomainId } });
            if (!categoriaRow) throw new Error('Categoria not found for transacao');

            // typed locals for data and valor to satisfy linter
            const data = (raw['data'] ?? {}) as { dia?: number; mes?: number; ano?: number };
            const valor = (raw['valor'] ?? {}) as { valor?: number; moeda?: string };
            const userDomainId = raw['userDomainId'] ? String(raw['userDomainId']) : undefined;
            const contaDomainId = raw['contaId'] ?? raw['conta_id'] ?? raw['conta'] ?? undefined;
            const contaDomainIdStr = contaDomainId ? String(contaDomainId) : undefined;

            // Extract year from transaction data for ID generation
            const year = data.ano ?? new Date().getFullYear();

            // Always generate sequential domain ID with year (override UUID from domain entity)
            const prefix = TransacaoIdHelper.generatePrefix(year);
            const yearTransactions = await this.repo
                .createQueryBuilder('t')
                .select('t.domainId')
                .where('t.domain_id LIKE :pattern', { pattern: `${prefix}-%` })
                .orderBy('t.id', 'DESC')
                .limit(100)
                .getMany();

            let maxSeq = 0;
            for (const t of yearTransactions) {
                const seq = TransacaoIdHelper.extractSequence(t.domainId, year);
                if (seq !== null && seq > maxSeq) maxSeq = seq;
            }
            const domainId = maxSeq === 0 ? TransacaoIdHelper.generateFirst(year) : TransacaoIdHelper.generateNext(maxSeq, year);

            // Prepare entity object; we'll possibly fill userDomainId from contaRow if missing
            const entityObj: Record<string, unknown> = {
                domainId,
                descricao: raw['descricao'],
                dia: data.dia ?? 0,
                mes: data.mes ?? 0,
                ano: data.ano ?? 0,
                valor: valor.valor ?? 0,
                moeda: valor.moeda ?? 'EUR',
                tipo: raw['tipo'],
                status: raw['status'],
                categoria: categoriaRow,
                categoriaId: categoriaRow.id,
                isPagamentoCartao: Boolean(raw['is_pagamento_cartao'] ?? false),
                ...(await this.resolverSugestao(raw))
            } as Record<string, unknown>;

            // if the domain object already contains conta or cartaoCredito, prefer that and resolve to persistence entity
            let contaRow: ContaEntity | null = null;
            if ((transacao as unknown as Record<string, unknown>).conta) {
                const contaDomain = (transacao as unknown as Record<string, unknown>).conta as { id: { toString(): string } };
                const contaRepo = repositorio(this.dataSource, ContaEntity);
                contaRow = await contaRepo.findOne({ where: { domainId: contaDomain.id.toString() } });
                if (!contaRow) throw new Error('Conta (from domain) not found for transacao');
                // Prefer explicit FK column to avoid relation-persistence inconsistencies
                entityObj['contaId'] = contaRow.id;
            } else if (contaDomainIdStr) {
                const contaRepo = repositorio(this.dataSource, ContaEntity);
                contaRow = await contaRepo.findOne({ where: { domainId: contaDomainIdStr } });
                if (!contaRow) throw new Error('Conta not found for transacao');
                entityObj['contaId'] = contaRow.id;
            }

            // If domain object contains contaDestino (for Despesa Mensal), resolve it
            if ((transacao as unknown as Record<string, unknown>).contaDestino) {
                const contaDestinoDomain = (transacao as unknown as Record<string, unknown>).contaDestino as { id: { toString(): string } };
                const contaRepo = repositorio(this.dataSource, ContaEntity);
                const contaDestinoRow = await contaRepo.findOne({ where: { domainId: contaDestinoDomain.id.toString() } });
                if (!contaDestinoRow) throw new Error('ContaDestino (from domain) not found for transacao');
                entityObj['contaDestinoId'] = contaDestinoRow.id;
            }

            // If domain object contains contaPoupanca (for Poupança), resolve it
            if ((transacao as unknown as Record<string, unknown>).contaPoupanca) {
                const contaPoupancaDomain = (transacao as unknown as Record<string, unknown>).contaPoupanca as { id: { toString(): string } };
                const contaRepo = repositorio(this.dataSource, ContaEntity);
                const contaPoupancaRow = await contaRepo.findOne({ where: { domainId: contaPoupancaDomain.id.toString() } });
                if (!contaPoupancaRow) throw new Error('ContaPoupanca (from domain) not found for transacao');
                entityObj['contaPoupancaId'] = contaPoupancaRow.id;
            }

            // determine userDomainId: prefer explicit value from mapped raw, otherwise derive from contaRow.userDomainId if available
            const userDomainIdVal = userDomainId ?? (contaRow ? contaRow.userDomainId : undefined) ?? (raw['user_domain_id'] ?? raw['userId'] ?? raw['userDomainId']);

            if (!userDomainIdVal) {
                this.logger.error('TransacaoRepo.save: missing userDomainId for transacao raw=%o, contaRow=%o', raw, contaRow);
                throw new Error('Missing userDomainId: authenticated user id was not provided in request nor could be derived from target account');
            }

            entityObj['userDomainId'] = String(userDomainIdVal);

            // If domain object contains cartaoCredito, resolve and attach too
            if ((transacao as unknown as Record<string, unknown>).cartaoCredito) {
                const cartaoDomain = (transacao as unknown as Record<string, unknown>).cartaoCredito as { id: { toString(): string } };
                // attempt to find CartaoCreditoEntity by domainId via repository manager
                try {
                    const cartao = await repositorio(this.dataSource, CartaoCreditoEntity).findOne({ where: { domainId: cartaoDomain.id.toString() } });
                    if (cartao) {
                        entityObj['cartaoCredito'] = cartao;
                        entityObj['cartaoCreditoId'] = cartao.id;
                    }
                } catch {
                    // ignore; cartao will remain unset if not found
                }
            }

            const entity = this.repo.create(entityObj as unknown as TransacaoEntity);

            const saved = await this.repo.save(entity);
            if (!saved) throw new Error('Failed to save transacao');

            // Re-fetch with relations to ensure categoria relation is present and DB types are accurate
            const persisted = await this.repo.findOne({ where: { id: (saved as TransacaoEntity).id }, relations: { categoria: true, conta: true, contaDestino: true, contaPoupanca: true, cartaoCredito: true } });
            if (!persisted) throw new Error('Failed to re-fetch saved transacao');

            // map persisted entity to domain; include userDomainId explicitly
            const savedRaw: Record<string, unknown> = {
                ...(persisted as unknown as Record<string, unknown>),
                user_domain_id: (persisted as TransacaoEntity).userDomainId,
                categoria: (persisted as TransacaoEntity).categoria ?? categoriaRow,
                conta: (persisted as TransacaoEntity).conta ?? undefined,
                contaDestino: (persisted as TransacaoEntity).contaDestino ?? undefined,
                contaPoupanca: (persisted as TransacaoEntity).contaPoupanca ?? undefined,
                cartaoCredito: (persisted as TransacaoEntity).cartaoCredito ?? undefined
            };

            // Ensure nested relation objects include snake_case user_domain_id so their mappers can read owner id
            try {
                if (savedRaw['conta']) {
                    const c = savedRaw['conta'] as Record<string, unknown>;
                    const persistedConta = (persisted as TransacaoEntity).conta;
                    if (persistedConta && persistedConta.userDomainId) c['user_domain_id'] = persistedConta.userDomainId;
                }
            } catch {
                // ignore
            }
            try {
                if (savedRaw['cartaoCredito']) {
                    const cc = savedRaw['cartaoCredito'] as Record<string, unknown>;
                    const persistedCc = (persisted as TransacaoEntity).cartaoCredito;
                    if (persistedCc && persistedCc.userDomainId) cc['user_domain_id'] = persistedCc.userDomainId;
                }
            } catch {
                // ignore
            }

            const domain = await TransacaoMap.toDomain(savedRaw);
            if (!domain) {
                this.logger.error('TransacaoRepo.save: failed to map savedRaw to domain. savedRaw=%o', savedRaw);
                throw new Error('Failed to map saved transacao to domain');
            }
            return domain;
        } catch (err) {
            this.logger.error('TransacaoRepo.save error: %o', err);
            throw err;
        }
    }

    /**
     * Resolves the sugestão columns of a mapped raw record: categoria_sugerida_id (domain id → numeric FK) and
     * origem_sugestao. Returns no fields when the domain object carries no sugestão, so callers never write NULL over
     * a stored one. A sugerida categoria that no longer exists is dropped: metric data never blocks a save.
     */
    private async resolverSugestao(raw: Record<string, unknown>): Promise<Record<string, unknown>> {
        const categoriaSugeridaDomainId = raw['categoria_sugerida_id'];
        const origemSugestao = raw['origem_sugestao'];
        if (!categoriaSugeridaDomainId || !origemSugestao) return {};

        const categoriaSugeridaRow = await repositorio(this.dataSource, CategoriaEntity)
            .findOne({ where: { domainId: String(categoriaSugeridaDomainId) } });
        if (!categoriaSugeridaRow) {
            this.logger.error('TransacaoRepo: categoria sugerida %s not found; sugestão not stored', categoriaSugeridaDomainId);
            return {};
        }

        return { categoriaSugeridaId: categoriaSugeridaRow.id, origemSugestao: String(origemSugestao) };
    }

    /**
     * Updates an existing Transacao in the database. Handles mapping from domain to persistence format,
     * resolves foreign key for Categoria, and returns the updated Transacao mapped back to domain.
     * @param transacao - The Transacao domain entity with updated fields. Must have a valid domainId to identify the record to update.
     */
    public async update(transacao: Transacao): Promise<Transacao> {
        try {
            const raw = TransacaoMap.toPersistence(transacao);

            // Resolve categoria FK
            const categoriaRepo = repositorio(this.dataSource, CategoriaEntity);
            const categoriaDomainId2 = String(raw['categoriaId'] ?? raw['categoria_id'] ?? raw['categoria'] ?? '');
            if (!categoriaDomainId2) throw new Error('Categoria id missing for transacao');
            const categoriaRow = await categoriaRepo.findOne({ where: { domainId: categoriaDomainId2 } });
            if (!categoriaRow) throw new Error('Categoria not found for transacao');

            const data = (raw['data'] ?? {}) as { dia?: number; mes?: number; ano?: number };
            const valor = (raw['valor'] ?? {}) as { valor?: number; moeda?: string };
            const userDomainId = raw['userDomainId'] ? String(raw['userDomainId']) : undefined;
            if (raw['domainId']) {
                // Resolve conta if provided
                let contaRowForUpdate: ContaEntity | null = null;
                const contaDomainIdForUpdate = raw['contaId'] ?? raw['conta_id'] ?? raw['conta'] ?? null;
                if (contaDomainIdForUpdate) {
                    const contaRepo = repositorio(this.dataSource, ContaEntity);
                    contaRowForUpdate = await contaRepo.findOne({ where: { domainId: String(contaDomainIdForUpdate) } });
                    if (!contaRowForUpdate) throw new Error('Conta not found for transacao');
                }

                // Resolve contaDestino if provided (for Despesa Mensal)
                let contaDestinoRowForUpdate: ContaEntity | null = null;
                const contaDestinoDomainIdForUpdate = raw['contaDestinoId'] ?? raw['conta_destino_id'] ?? raw['contaDestino'] ?? null;
                if (contaDestinoDomainIdForUpdate) {
                    const contaRepo = repositorio(this.dataSource, ContaEntity);
                    contaDestinoRowForUpdate = await contaRepo.findOne({ where: { domainId: String(contaDestinoDomainIdForUpdate) } });
                    if (!contaDestinoRowForUpdate) throw new Error('Conta destino not found for transacao');
                }

                // Resolve contaPoupanca if provided (for Poupança)
                let contaPoupancaRowForUpdate: ContaEntity | null = null;
                const contaPoupancaDomainIdForUpdate = raw['contaPoupancaId'] ?? raw['conta_poupanca_id'] ?? null;
                if (contaPoupancaDomainIdForUpdate) {
                    const contaRepo = repositorio(this.dataSource, ContaEntity);
                    contaPoupancaRowForUpdate = await contaRepo.findOne({ where: { domainId: String(contaPoupancaDomainIdForUpdate) } });
                    if (!contaPoupancaRowForUpdate) throw new Error('Conta poupanca not found for transacao');
                }

                // Resolve cartaoCredito if provided
                let cartaoRowForUpdate = null;
                const cartaoDomainIdForUpdate = raw['cartaoCreditoId'] ?? raw['cartao_credito_id'] ?? raw['cartaoCredito'] ?? null;
                if (cartaoDomainIdForUpdate) {
                    const cartaoRepo = repositorio(this.dataSource, CartaoCreditoEntity);
                    cartaoRowForUpdate = await cartaoRepo.findOne({ where: { domainId: String(cartaoDomainIdForUpdate) } });
                    if (!cartaoRowForUpdate) throw new Error('Cartao credito not found for transacao');
                }

                const updateSet: Record<string, unknown> = {
                    descricao: String(raw['descricao'] ?? ''),
                    dia: data.dia ?? 0,
                    mes: data.mes ?? 0,
                    ano: data.ano ?? 0,
                    valor: valor.valor ?? 0,
                    moeda: valor.moeda ?? 'EUR',
                    tipo: String(raw['tipo'] ?? ''),
                    status: String(raw['status'] ?? ''),
                    categoriaId: categoriaRow.id,
                    isPagamentoCartao: Boolean(raw['is_pagamento_cartao'] ?? false)
                };

                // Only update foreign keys if they were provided (to avoid overwriting with null)
                if (contaRowForUpdate !== null) updateSet['contaId'] = contaRowForUpdate.id;
                if (contaDestinoRowForUpdate !== null) updateSet['contaDestinoId'] = contaDestinoRowForUpdate.id;
                if (contaPoupancaRowForUpdate !== null) updateSet['contaPoupancaId'] = contaPoupancaRowForUpdate.id;
                if (cartaoRowForUpdate !== null) updateSet['cartaoCreditoId'] = cartaoRowForUpdate.id;
                // Same for the sugestão: a domain object read without it must not clear the stored columns
                Object.assign(updateSet, await this.resolverSugestao(raw));

                await this.repo.createQueryBuilder()
                    .update(TransacaoEntity)
                    .set(updateSet)
                    .where('domain_id = :domainId', { domainId: raw['domainId'] })
                    .execute();

                const saved = await this.repo.findOne({
                    where: { domainId: raw['domainId'] as string },
                    relations: { categoria: true, conta: true, contaDestino: true, contaPoupanca: true, cartaoCredito: true }
                });
                if (!saved) throw new Error('Failed to find updated transacao by domainId');
                const savedRaw: Record<string, unknown> = {
                    ...(saved as unknown as Record<string, unknown>),
                    user_domain_id: (saved as TransacaoEntity).userDomainId,
                    categoria: (saved as TransacaoEntity).categoria ?? categoriaRow,
                    conta: (saved as TransacaoEntity).conta ?? undefined,
                    contaDestino: (saved as TransacaoEntity).contaDestino ?? undefined,
                    contaPoupanca: (saved as TransacaoEntity).contaPoupanca ?? undefined,
                    cartaoCredito: (saved as TransacaoEntity).cartaoCredito ?? undefined
                };
                const domain = await TransacaoMap.toDomain(savedRaw);
                if (!domain) {
                    this.logger.error('TransacaoRepo.update: failed to map savedRaw to domain. savedRaw=%o', savedRaw);
                    throw new Error('Failed to map updated transacao to domain');
                }
                return domain;
            }

            // Fallback: save (may insert)
            const entityObj2: Record<string, unknown> = {
                domainId: raw['domainId'],
                descricao: raw['descricao'],
                dia: data.dia ?? 0,
                mes: data.mes ?? 0,
                ano: data.ano ?? 0,
                valor: valor.valor ?? 0,
                moeda: valor.moeda ?? 'EUR',
                tipo: raw['tipo'],
                status: raw['status'],
                categoria: categoriaRow,
                categoriaId: categoriaRow.id,
                userDomainId: userDomainId,
                isPagamentoCartao: Boolean(raw['is_pagamento_cartao'] ?? false),
                ...(await this.resolverSugestao(raw))
            } as Record<string, unknown>;
            const contaDomainId2 = raw['contaId'] ?? raw['conta_id'] ?? raw['conta'] ?? undefined;
            if (contaDomainId2) {
                const contaRepo = repositorio(this.dataSource, ContaEntity);
                const contaRow = await contaRepo.findOne({ where: { domainId: String(contaDomainId2) } });
                if (!contaRow) throw new Error('Conta not found for transacao');
                entityObj2['conta'] = contaRow;
                entityObj2['contaId'] = contaRow.id;
            }
            const entity = this.repo.create(entityObj2 as unknown as TransacaoEntity);

            const saved = await this.repo.save(entity);
            if (!saved) throw new Error('Failed to update transacao');
            const savedRaw: Record<string, unknown> = {
                ...(saved as unknown as Record<string, unknown>),
                user_domain_id: (saved as TransacaoEntity).userDomainId,
                categoria: (saved as TransacaoEntity).categoria ?? categoriaRow,
                conta: (saved as TransacaoEntity).conta ?? undefined,
                contaDestino: (saved as TransacaoEntity).contaDestino ?? undefined,
                cartaoCredito: (saved as TransacaoEntity).cartaoCredito ?? undefined
            };
            const domain = await TransacaoMap.toDomain(savedRaw);
            if (!domain) {
                this.logger.error('TransacaoRepo.update (fallback save): failed to map savedRaw to domain. savedRaw=%o', savedRaw);
                throw new Error('Failed to map updated transacao to domain');
            }
            return domain;
        } catch (err) {
            this.logger.error('TransacaoRepo.update error: %o', err);
            throw err;
        }
    }

    /**
     * Deletes a Transacao from the database by its domain ID.
     * @param transacaoId - The domain ID of the Transacao to delete.
     */
    public async delete(transacaoId: string): Promise<void> {
        try {
            await this.repo.delete({ domainId: transacaoId });
        } catch (err) {
            this.logger.error('TransacaoRepo.delete error: %o', err);
            throw err;
        }
    }

    /**
     * Finds a Transacao by its domain ID. Returns the Transacao mapped to domain format, or null if not found.
     * @param transacaoId - The domain ID of the Transacao to find.
     */
    public async findById(transacaoId: string): Promise<Transacao | null> {
        try {
            const row = await this.repo.findOne({
                where: { domainId: transacaoId },
                relations: { categoria: true, conta: true, contaDestino: true, contaPoupanca: true, cartaoCredito: true }
            });
            if (!row) return null;
            // include user_domain_id in raw for mapping
            const rowEntity = row as TransacaoEntity;
            const raw: Record<string, unknown> = { ...(row as unknown as Record<string, unknown>), user_domain_id: rowEntity.userDomainId };
            return await TransacaoMap.toDomain(raw);
        } catch (err) {
            this.logger.error('TransacaoRepo.findById error: %o', err);
            throw err;
        }
    }

    public async findAll(userId: string): Promise<Transacao[]> {
        try {
            const rows = await this.repo.find({
                where: { userDomainId: userId },
                relations: { categoria: true, conta: true, contaDestino: true, contaPoupanca: true, cartaoCredito: true },
                order: { id: 'DESC' }
            });
            const res: Transacao[] = [];
            for (const r of rows) {
                const rowEntity = r as TransacaoEntity;
                const raw: Record<string, unknown> = {
                    ...(r as unknown as Record<string, unknown>),
                    user_domain_id: rowEntity.userDomainId
                };
                const d = await TransacaoMap.toDomain(raw);
                if (d) res.push(d);
            }
            return res;
        } catch (err) {
            this.logger.error('TransacaoRepo.findAll error: %o', err);
            throw err;
        }
    }

    /**
     * Aggregated history of a user's transações for the categoria suggestion (F0009): one row per (descricao,
     * categoria) with its count and most recent created_at. "Pagamento X" records are left out, since their
     * categoria is assigned by the system. The descricao is returned raw; callers normalize it.
     * @param userDomainId - The domain ID of the user whose history is read.
     */
    public async findHistoricoDescricoes(userDomainId: string): Promise<IHistoricoDescricao[]> {
        try {
            const rows = await this.repo.createQueryBuilder('t')
                .innerJoin('t.categoria', 'c')
                .select('t.descricao', 'descricao')
                .addSelect('c.domainId', 'categoriaDomainId')
                .addSelect('COUNT(*)', 'total')
                .addSelect('MAX(t.createdAt)', 'ultima')
                .where('t.userDomainId = :userDomainId', { userDomainId })
                .andWhere('t.isPagamentoCartao = false')
                .groupBy('t.descricao')
                .addGroupBy('c.domainId')
                .getRawMany<{ descricao: string; categoriaDomainId: string; total: string | number; ultima: string | Date }>();

            return rows.map(r => ({
                descricao: String(r.descricao),
                categoriaDomainId: String(r.categoriaDomainId),
                total: Number(r.total),
                ultima: new Date(r.ultima)
            }));
        } catch (err) {
            this.logger.error('TransacaoRepo.findHistoricoDescricoes error: %o', err);
            throw err;
        }
    }

    /**
     * Counts the transações with a suggestion created since `desde`, per (origem, ano, mes of created_at), and how many
     * of them kept the suggested categoria. Without userDomainId (Admin) every user is counted.
     */
    public async findMetricasSugestao(userDomainId: string | undefined, desde: Date): Promise<IMetricaSugestaoLinha[]> {
        try {
            const query = this.repo.createQueryBuilder('t')
                .select('t.origemSugestao', 'origem')
                .addSelect('EXTRACT(YEAR FROM t.createdAt)', 'ano')
                .addSelect('EXTRACT(MONTH FROM t.createdAt)', 'mes')
                .addSelect('COUNT(*)', 'sugestoes')
                .addSelect('SUM(CASE WHEN t.categoriaId = t.categoriaSugeridaId THEN 1 ELSE 0 END)', 'aceites')
                .where('t.categoriaSugeridaId IS NOT NULL')
                .andWhere('t.origemSugestao IS NOT NULL')
                .andWhere('t.isPagamentoCartao = false')
                .andWhere('t.createdAt >= :desde', { desde });
            if (userDomainId) {
                query.andWhere('t.userDomainId = :userDomainId', { userDomainId });
            }

            const rows = await query
                .groupBy('t.origemSugestao')
                .addGroupBy('EXTRACT(YEAR FROM t.createdAt)')
                .addGroupBy('EXTRACT(MONTH FROM t.createdAt)')
                .getRawMany<{ origem: string; ano: string | number; mes: string | number; sugestoes: string | number; aceites: string | number }>();

            return rows.map(r => ({
                origem: String(r.origem),
                ano: Number(r.ano),
                mes: Number(r.mes),
                sugestoes: Number(r.sugestoes),
                aceites: Number(r.aceites)
            }));
        } catch (err) {
            this.logger.error('TransacaoRepo.findMetricasSugestao error: %o', err);
            throw err;
        }
    }
}

