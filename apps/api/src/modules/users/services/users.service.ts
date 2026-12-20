import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { and, eq, ilike, sql, users, type SQL } from 'db';
import { WorkspaceDb } from '../../../database/workspace-db.service.js';
import type {
  CreateUserInput,
  User,
  UsersFilter,
  UserWithPasswordHash,
} from '../types/types.js';
import { escapeLike, isUniqueViolation } from '../utils/utils.js';

const BCRYPT_SALT_ROUNDS = 10;

// Columns safe to return: everything except password_hash.
const publicColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  createdAt: users.createdAt,
};

@Injectable()
export class UsersService {
  constructor(private readonly db: WorkspaceDb) {}

  /**
   * Returns all users. `email` and `name` filter by a case-insensitive
   * substring; when both are given, a user must match both.
   */
  public async getUsers(filter: UsersFilter = {}): Promise<User[]> {
    const conditions: SQL[] = [];
    if (filter.email) {
      conditions.push(ilike(users.email, `%${escapeLike(filter.email)}%`));
    }
    if (filter.name) {
      conditions.push(ilike(users.name, `%${escapeLike(filter.name)}%`));
    }

    return this.db.runUnscoped((db) =>
      db
        .select(publicColumns)
        .from(users)
        .where(and(...conditions))
        .orderBy(users.createdAt),
    );
  }

  public async getUserById(id: string): Promise<User> {
    const [user] = await this.db.runUnscoped((db) =>
      db.select(publicColumns).from(users).where(eq(users.id, id)).limit(1),
    );
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  /**
   * For login only: returns the password hash too. Matches email
   * case-insensitively, the same way users_email_lower_idx keeps it unique.
   */
  public async getUserWithPasswordHashByEmail(
    email: string,
  ): Promise<UserWithPasswordHash | undefined> {
    const [user] = await this.db.runUnscoped((db) =>
      db
        .select({ ...publicColumns, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(sql`lower(${users.email})`, email.trim().toLowerCase()))
        .limit(1),
    );
    return user;
  }

  public async createUser(input: CreateUserInput): Promise<User> {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    try {
      const [user] = await this.db.runUnscoped((db) =>
        db
          .insert(users)
          .values({
            email: input.email.trim(),
            name: input.name.trim(),
            passwordHash,
          })
          .returning(publicColumns),
      );
      return user;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          `User with email ${input.email} already exists`,
        );
      }
      throw error;
    }
  }
}
