import { Service, Inject } from 'typedi';
import type IUserRepo from './IUserRepo.js';
import { User } from '../../domain/User/Entities/User.js';
import { UserMap } from '../../mappers/UserMap.js';
import { UserEntity } from '../../persistence/entities/UserEntity.js';
import type { DataSource, Repository } from 'typeorm';
import { UserIdHelper, extractSequenceNumber } from '../../utils/IDGenerator.js';

/**
 * User Repository implementation using TypeORM. This class is responsible for handling all database operations related
 * to the User entity, including saving, finding by email or domain ID, retrieving all users, and deleting by domain ID.
 * It uses a Mapper to convert between the domain model and the persistence model.
 * The repository is designed to be injected with a DataSource and a logger, allowing for flexible configuration and
 * testing.
 * Error handling is implemented to log any issues that arise during database operations, ensuring that problems can
 * be diagnosed and addressed effectively.
 * The repository methods return domain entities, abstracting away the details of the underlying database interactions
 * from the rest of the application.
 */
@Service()
export default class UserRepo implements IUserRepo {
    private repo: Repository<UserEntity>;

    /**
     * Constructor for the UserRepo class. It initializes the repository by injecting a DataSource and a logger. The
     * DataSource is used to get the repository for the UserEntity, which allows for performing database operations.
     * The logger is used to log any errors that occur during these operations.
     * @param dataSource - The DataSource instance used to access the database and perform operations on the UserEntity.
     * @param logger - A logging instance used to log errors and other relevant information during database operations.
     */
    constructor(
        @Inject('dataSource') private dataSource: DataSource,
        @Inject('logger') private logger: any
    ) {
        this.repo = this.dataSource.getRepository(UserEntity);
    }

    /**
     * Saves a User entity to the database. It first converts the domain User object to a persistence format using the
     * @param user - The User domain entity that needs to be saved to the database. This object will be mapped to a
     * persistence format before being saved.
     * @returns A Promise that resolves to the saved User domain entity. If the save operation is successful, the method
     * returns the User object as it exists in the domain model after being persisted. If there is an error during the
     * save operation, it logs the error and rethrows it.
     */
    public async save(user: User): Promise<User> {
        try {
            const raw = UserMap.toPersistence(user);

            // Always generate sequential domain ID (override UUID from domain entity)
            const allUsers = await this.repo.find({ select: { domainId: true }, order: { id: 'DESC' }, take: 100 });
            let maxSeq = 0;
            for (const u of allUsers) {
                const seq = extractSequenceNumber(u.domainId, UserIdHelper.prefix);
                if (seq !== null && seq > maxSeq) maxSeq = seq;
            }
            raw.domainId = maxSeq === 0 ? UserIdHelper.generateFirst() : UserIdHelper.generateNext(maxSeq);

            // TypeORM: create() creates an instance of the entity with the given data, but does not save it to the database.
            const entity = this.repo.create(raw);
            const saved = await this.repo.save(entity);

            const domain = await UserMap.toDomain(saved);

            if (!domain) throw new Error('Failed to map saved user to domain');
            return domain;
        } catch (err) {
            this.logger.error('UserRepo.save error: %o', err);
            throw err;
        }
    }

    /**
     * Finds a User entity in the database by its domain ID. It queries the database for a record matching the provided
     * domain ID. If a record is found, it uses the UserMap to convert the persistence format back to the domain model and
     * returns it. If no record is found, it returns null.
     * @param domainId - The domain ID of the User to be found in the database. This is used as a search criterion to
     * locate the corresponding User record.
     * @returns A Promise that resolves to a User domain entity if a matching record is found, or null if no such record
     * exists. If there is an error during the database query, it logs the error and rethrows it.
     */
    public async findByDomainId(domainId: string): Promise<User | null> {
        const row = await this.repo.findOne({ where: { domainId } });
        if (!row) return null;
        return await UserMap.toDomain(row);
    }

    /**
     * Finds all User entities in the database. It retrieves all records from the UserEntity table, ordered by domain ID
     * in ascending order. For each record, it uses the UserMap to convert the persistence format back to the domain model
     * and collects them into an array, which is then returned.
     * @returns A Promise that resolves to an array of User domain entities representing all the User records in the
     * database. If there is an error during the database query, it logs the error and rethrows it.
     */
    public async findAll(): Promise<User[]> {
        const rows = await this.repo.find({ where: { isActive: true }, order: { domainId: 'ASC' } });
        const res: User[] = [];

        for (const r of rows) {
            const d = await UserMap.toDomain(r);
            if (d) res.push(d);
        }
        return res;
    }

    /**
     * Finds an active User by email. Soft-deleted users (is_active = false) are not returned, so they cannot log in.
     */
    public async findActiveByEmail(email: string): Promise<User | null> {
        try {
            const row = await this.repo.createQueryBuilder('user')
                .where('LOWER(user.email) = LOWER(:email)', { email })
                .andWhere('user.is_active = :isActive', { isActive: true })
                .getOne();
            if (!row) return null;
            return await UserMap.toDomain(row);
        } catch (err) {
            this.logger.error('UserRepo.findActiveByEmail error: %o', err);
            throw err;
        }
    }

    /**
     * Finds an active User by domain ID. Used by the auth middleware to reject tokens of deleted users.
     *
     * UserMap falls back to the numeric row id when domain_id is empty (legacy rows), and that id is what login puts
     * in the token and the session. The same fallback is resolved here, so such a user is not rejected as inactive.
     */
    public async findActiveByDomainId(domainId: string): Promise<User | null> {
        try {
            const row = await this.repo.createQueryBuilder('user')
                .where('user.is_active = :isActive', { isActive: true })
                .andWhere(
                    "(user.domain_id = :domainId OR (COALESCE(user.domain_id, '') = '' AND CAST(user.id AS text) = :domainId))",
                    { domainId }
                )
                .getOne();
            if (!row) return null;
            return await UserMap.toDomain(row);
        } catch (err) {
            this.logger.error('UserRepo.findActiveByDomainId error: %o', err);
            throw err;
        }
    }

    /**
     * Soft-deletes the active User with this email (is_active = false). The row is kept so the user's data keeps its
     * owner reference. Only the active row is matched: a re-registered email may also have older, deleted rows.
     */
    public async deleteByEmail(email: string): Promise<void> {
        try {
            await this.repo.createQueryBuilder()
                .update(UserEntity)
                .set({ isActive: false })
                .where('LOWER(email) = LOWER(:email)', { email })
                .andWhere('is_active = :isActive', { isActive: true })
                .execute();
        } catch (err) {
            this.logger.error('UserRepo.deleteByEmail error: %o', err);
            throw err;
        }
    }

    /**
     * Updates the active User with this email. Older, soft-deleted rows with the same email are left untouched.
     */
    public async updateByEmail(user: User, email: string): Promise<User> {
        try {
            const raw = UserMap.toPersistence(user);

            // Update the row matched by email
            await this.repo.createQueryBuilder()
                .update(UserEntity)
                .set({
                    email: raw.email,
                    name: raw.name,
                    passwordHash: raw.passwordHash,
                    role: raw.role
                })
                .where('LOWER(email) = LOWER(:email)', { email })
                .andWhere('is_active = :isActive', { isActive: true })
                .execute();

            // Reload the updated row
            const saved = await this.repo.createQueryBuilder('user')
                .where('LOWER(user.email) = LOWER(:email)', { email })
                .andWhere('user.is_active = :isActive', { isActive: true })
                .getOne();

            if (!saved) throw new Error('Failed to find updated user by email');

            const domain = await UserMap.toDomain(saved);
            if (!domain) throw new Error('Failed to map updated user to domain');
            return domain;
        } catch (err) {
            this.logger.error('UserRepo.updateByEmail error: %o', err);
            throw err;
        }
    }
}
