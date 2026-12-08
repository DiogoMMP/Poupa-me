import { Service, Inject } from 'typedi';
import type { DataSource, Repository } from 'typeorm';
import type IContaRepo from './IContaRepo.js';
import { ContaMap } from '../../mappers/ContaMap.js';
import { ContaEntity } from '../../persistence/entities/ContaEntity.js';
import { Conta } from '../../domain/Conta/Entities/Conta.js';
import { ContaIdHelper, extractSequenceNumber } from '../../utils/IDGenerator.js';
import { apagarContaComFilhos, contarFilhosDaConta, type IContagemFilhos } from '../Shared/CascataSoftDelete.js';
import { repositorio } from '../Shared/UnidadeDeTrabalho.js';

/**
 * Repository implementation for Conta using TypeORM. Handles all database interactions for Conta entities.
 */
@Service()
export default class ContaRepo implements IContaRepo {
    /** Bound to the open unit of work, when there is one (see UnidadeDeTrabalho). */
    private get repo(): Repository<ContaEntity> {
        return repositorio(this.dataSource, ContaEntity);
    }

    constructor(
        @Inject('dataSource') private dataSource: DataSource,
        @Inject('logger') private logger: { error: (...args: unknown[]) => void }
    ) {}

    /**
     * Saves a new Conta to the database. Converts the domain object to a persistence format, creates an entity, and saves it.
     * @param conta The Conta domain object to save.
     * @returns The saved Conta domain object with updated information from the database.
     */
    public async save(conta: Conta): Promise<Conta> {
        try {
            const raw = ContaMap.toPersistence(conta) as {
                domainId?: string;
                nome?: string;
                icon?: string;
                saldo?: { valor?: number; moeda?: string } | number;
                user_domain_id?: string;
                userDomainId?: string;
                banco_id?: string | null;
            };

            let domainId = String(raw.domainId ?? '');

            // Always generate sequential domain ID (override UUID from domain entity)
            const allContas = await this.repo.find({ select: { domainId: true }, order: { id: 'DESC' }, take: 100 });
            let maxSeq = 0;
            for (const c of allContas) {
                const seq = extractSequenceNumber(c.domainId, ContaIdHelper.prefix);
                if (seq !== null && seq > maxSeq) maxSeq = seq;
            }
            domainId = maxSeq === 0 ? ContaIdHelper.generateFirst() : ContaIdHelper.generateNext(maxSeq);

            const nome = String(raw.nome ?? '');
            const icon = String(raw.icon ?? '');
            const userDomainId = String(raw.user_domain_id ?? raw.userDomainId ?? '');

            const saldoVal = typeof raw.saldo === 'number'
                ? Number(raw.saldo)
                : Number((raw.saldo && (raw.saldo as { valor?: number }).valor) ?? 0);
            const moedaVal = typeof raw.saldo === 'object' && raw.saldo ? (raw.saldo as { moeda?: string }).moeda ?? 'EUR' : 'EUR';

            const entityObj: Record<string, unknown> = {
                domainId,
                nome,
                icon,
                saldo: saldoVal,
                moeda: moedaVal,
                userDomainId,
                bancoId: raw.banco_id ?? null
            };

            // Check for an existing active account with the same name within the same bank. Soft-deleted rows are
            // ignored: recreating a deleted account inserts a new row instead of overwriting the deleted one.
            if (nome) {
                const bancoId = entityObj.bancoId as string | null ?? null;
                const qb = this.repo.createQueryBuilder('c')
                    .where('LOWER(c.nome) = LOWER(:nome)', { nome })
                    .andWhere('c.is_active = :isActive', { isActive: true });
                if (bancoId) {
                    qb.andWhere('c.bancoId = :bancoId', { bancoId });
                } else {
                    qb.andWhere('c.bancoId IS NULL');
                }
                const existingByName = await qb.getOne();

                if (existingByName) {
                    // If the existing by-name belongs to the same user, update and return it
                    if (existingByName.userDomainId === userDomainId) {
                        await this.repo.createQueryBuilder()
                            .update(ContaEntity)
                            .set({
                                nome,
                                icon,
                                saldo: saldoVal,
                                moeda: moedaVal,
                                userDomainId
                            })
                            .where('id = :id', { id: existingByName.id })
                            .execute();

                        const savedRow = await this.repo.findOne({ where: { id: existingByName.id } });
                        if (!savedRow) throw new Error('Failed to find updated conta after duplicate-name update');
                        const savedRaw: Record<string, unknown> = {
                            ...(savedRow as unknown as Record<string, unknown>),
                            user_domain_id: (savedRow as ContaEntity).userDomainId,
                            domain_id: (savedRow as ContaEntity).domainId,
                            saldo: (savedRow as ContaEntity).saldo,
                            moeda: (savedRow as ContaEntity).moeda
                        };
                        const domain = await ContaMap.toDomain(savedRaw);
                        if (!domain) throw new Error('Failed to map updated conta to domain');
                        return domain;
                    }

                    // Name already taken by another user -> conflict
                    throw new Error('Conta nome already in use');
                }
            }

            const entity = this.repo.create(entityObj as unknown as ContaEntity);
            const saved = await this.repo.save(entity);
            if (!saved) throw new Error('Failed to save conta');

            const savedRaw: Record<string, unknown> = {
                ...(saved as unknown as Record<string, unknown>),
                user_domain_id: (saved as ContaEntity).userDomainId,
                domain_id: (saved as ContaEntity).domainId,
                saldo: (saved as ContaEntity).saldo,
                moeda: (saved as ContaEntity).moeda
            };
            const domain = await ContaMap.toDomain(savedRaw);
            if (!domain) throw new Error('Failed to map saved conta to domain');
            return domain;
        } catch (err) {
            this.logger.error('ContaRepo.save error: %o', err);
            throw err;
        }
    }

    /**
     * Updates an existing Conta in the database. Uses the domainId to find the record and updates the fields accordingly.
     * @param conta The Conta domain object with updated information. Must include the domainId to identify which record to update.
     * @returns The updated Conta domain object after saving the changes to the database.
     */
    public async update(conta: Conta): Promise<Conta> {
        try {
            const raw = ContaMap.toPersistence(conta) as {
                domainId?: string;
                nome?: string;
                icon?: string;
                saldo?: { valor?: number; moeda?: string } | number;
                user_domain_id?: string;
                userDomainId?: string;
                banco_id?: string | null;
            };

            const domainId = String(raw.domainId ?? '');
            if (!domainId) throw new Error('Conta missing domainId for update');

            const nomeVal = String(raw.nome ?? '');
            const iconVal = String(raw.icon ?? '');
            const saldoVal2 = typeof raw.saldo === 'number' ? Number(raw.saldo) : Number((raw.saldo && (raw.saldo as { valor?: number }).valor) ?? 0);
            const moedaVal2 = typeof raw.saldo === 'object' && raw.saldo ? (raw.saldo as { moeda?: string }).moeda ?? 'EUR' : 'EUR';
            const userDomainIdVal = String(raw.user_domain_id ?? raw.userDomainId ?? '');

            await this.repo.createQueryBuilder()
                .update(ContaEntity)
                .set({
                    nome: nomeVal,
                    icon: iconVal,
                    saldo: saldoVal2,
                    moeda: moedaVal2,
                    userDomainId: userDomainIdVal,
                    bancoId: raw.banco_id ?? null
                })
                .where('domain_id = :domainId', { domainId })
                .execute();

            const saved = await this.repo.findOne({ where: { domainId } });
            if (!saved) throw new Error('Failed to find updated conta by domainId');

            const savedRaw2: Record<string, unknown> = { ...(saved as unknown as Record<string, unknown>), user_domain_id: (saved as ContaEntity).userDomainId };
            const domain2 = await ContaMap.toDomain(savedRaw2);
            if (!domain2) throw new Error('Failed to map updated conta to domain');
            return domain2;
        } catch (err) {
            this.logger.error('ContaRepo.update error: %o', err);
            throw err;
        }
    }

    /**
     * Finds a Conta by domainId only if it is active. Used to validate new movimentos and new links: a soft-deleted
     * Conta returns null. Reversals and balance updates keep using findById, which also returns inactive rows.
     * @param contaId The domainId of the Conta.
     */
    public async findActiveById(contaId: string): Promise<Conta | null> {
        const ativa = await this.repo.count({ where: { domainId: contaId, isActive: true } });
        return ativa > 0 ? this.findById(contaId) : null;
    }

    /**
     * Counts the active Cartões paid from the Conta and the active regras that reference it — what a cascade delete
     * would deactivate.
     * @param contaId The domainId of the Conta.
     */
    public async contarFilhosAtivos(contaId: string): Promise<IContagemFilhos> {
        try {
            return await contarFilhosDaConta(this.dataSource, contaId);
        } catch (err) {
            this.logger.error('ContaRepo.contarFilhosAtivos error: %o', err);
            throw err;
        }
    }

    /**
     * Soft-deletes the Conta, the Cartões paid from it and the regras that reference it, in one transaction.
     * @param contaId The domainId of the Conta.
     */
    public async deleteComFilhos(contaId: string): Promise<void> {
        try {
            await this.dataSource.transaction(manager => apagarContaComFilhos(manager, contaId));
        } catch (err) {
            this.logger.error('ContaRepo.deleteComFilhos error: %o', err);
            throw err;
        }
    }

    /**
     * Soft-deletes a Conta by its domainId (is_active = false). The row is kept so transações and cartões keep their FK.
     * @param contaId The domainId of the Conta to delete.
     */
    public async delete(contaId: string): Promise<void> {
        try {
            await this.repo.createQueryBuilder()
                .update(ContaEntity)
                .set({ isActive: false })
                .where('domain_id = :domainId', { domainId: contaId })
                .execute();
        } catch (err) {
            this.logger.error('ContaRepo.delete error: %o', err);
            throw err;
        }
    }

    /**
     * Finds a Conta by its domainId. Executes a query to retrieve the record and maps it back to the domain object.
     * @param contaId The domainId of the Conta to find.
     * @returns The found Conta domain object, or null if not found.
     */
    public async findById(contaId: string): Promise<Conta | null> {
        try {
            const row = await this.repo.findOne({ where: { domainId: contaId } });
            if (!row) return null;
            const rowEntity = row as ContaEntity;
            const raw: Record<string, unknown> = { ...(row as unknown as Record<string, unknown>), user_domain_id: rowEntity.userDomainId };
            return await ContaMap.toDomain(raw);
        } catch (err) {
            this.logger.error('ContaRepo.findById error: %o', err);
            throw err;
        }
    }

    /**
     * Finds all Conta records, optionally filtering by user domain ID and banco domain ID. Executes a query to retrieve the records and maps them back to domain objects.
     * @param userId Optional user domain ID to filter the Conta records. If provided, only Conta records associated with this user will be returned.
     * @param bancoId Optional banco domain ID to filter the Conta records. If provided, only Conta records associated with this banco will be returned.
     * @returns An array of Conta domain objects matching the criteria.
     */
    public async findAll(userId?: string, bancoId?: string, includeInactive = false): Promise<Conta[]> {
        try {
            let rows: ContaEntity[];
            const qb = this.repo.createQueryBuilder('c')
                .orderBy('c.id', 'ASC');

            if (!includeInactive) {
                qb.andWhere('c.is_active = :isActive', { isActive: true });
            }
            if (userId) {
                qb.andWhere('c.user_domain_id = :userId', { userId });
            }
            if (bancoId) {
                qb.andWhere('c.banco_id = :bancoId', { bancoId });
            }

            // eslint-disable-next-line prefer-const
            rows = await qb.getMany();

            const res: Conta[] = [];
            for (const r of rows) {
                const rowEntity = r as ContaEntity;
                const raw: Record<string, unknown> = { ...(r as unknown as Record<string, unknown>), user_domain_id: rowEntity.userDomainId };
                const d = await ContaMap.toDomain(raw);
                if (d) res.push(d);
            }
            return res;
        } catch (err) {
            this.logger.error('ContaRepo.findAll error: %o', err);
            throw err;
        }
    }
}
