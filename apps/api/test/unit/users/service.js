import { ConflictException, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { createDb } from 'db';
import { UsersService } from '@/modules/users/services/users.service.js';

// The service runs on a real drizzle instance; only the pg pool's query is
// stubbed. So the tests check the SQL and parameters Postgres would get,
// without needing a database.

// AuthService compares unknown emails against a dummy hash of this cost, so
// both must stay equal or login timing reveals which emails exist.
const BCRYPT_ROUNDS = 10;

const ID = '6f1c2a7e-3b9d-4c3e-9a51-2d8f0e4b7c11';
const CREATED_AT = '2026-01-01 00:00:00+00';

// Rows come back in array mode, in the order of the selected columns.
const publicRow = [ID, 'alice@example.com', 'Alice', CREATED_AT];
const expectedUser = {
  id: ID,
  email: 'alice@example.com',
  name: 'Alice',
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

describe('UsersService', () => {
  let db;
  let query;
  let service;

  const lastQuery = () => {
    const [config, params] = query.mock.lastCall;
    return { text: config.text, params };
  };

  beforeEach(() => {
    db = createDb('postgres://unused@localhost:1/unused');
    query = vi.spyOn(db.$client, 'query').mockResolvedValue({ rows: [] });
    service = new UsersService({ runUnscoped: (fn) => fn(db) });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await db.$client.end();
  });

  describe('getUsers', () => {
    it('returns every user, oldest first, without the password hash', async () => {
      query.mockResolvedValue({ rows: [publicRow] });

      await expect(service.getUsers()).resolves.toEqual([expectedUser]);

      const { text, params } = lastQuery();
      expect(text).not.toMatch(/where/i);
      expect(text).not.toContain('password_hash');
      expect(text).toMatch(/order by "users"\."created_at"$/);
      expect(params).toEqual([]);
    });

    it('filters by a case-insensitive substring of the email', async () => {
      await service.getUsers({ email: 'alice' });

      const { text, params } = lastQuery();
      expect(text).toMatch(/where "users"\."email" ilike \$1/);
      expect(params).toEqual(['%alice%']);
    });

    it('requires both email and name to match when both are given', async () => {
      await service.getUsers({ email: 'alice', name: 'Ali' });

      const { text, params } = lastQuery();
      expect(text).toMatch(
        /where \("users"\."email" ilike \$1 and "users"\."name" ilike \$2\)/,
      );
      expect(params).toEqual(['%alice%', '%Ali%']);
    });

    it('matches %, _ and \\ in the filter literally', async () => {
      await service.getUsers({ email: 'a_b%c\\d', name: '100%' });

      expect(lastQuery().params).toEqual(['%a\\_b\\%c\\\\d%', '%100\\%%']);
    });
  });

  describe('getUserById', () => {
    it('returns the user with that id, without the password hash', async () => {
      query.mockResolvedValue({ rows: [publicRow] });

      await expect(service.getUserById(ID)).resolves.toEqual(expectedUser);

      const { text, params } = lastQuery();
      expect(text).toMatch(/where "users"\."id" = \$1 limit \$2$/);
      expect(text).not.toContain('password_hash');
      expect(params).toEqual([ID, 1]);
    });

    it('throws NotFoundException naming the id when there is no such user', async () => {
      const error = await service.getUserById(ID).catch((e) => e);

      expect(error).toBeInstanceOf(NotFoundException);
      expect(error.message).toBe(`User ${ID} not found`);
    });
  });

  describe('getUserWithPasswordHashByEmail', () => {
    it('finds the user by trimmed, lower-cased email and returns the hash', async () => {
      query.mockResolvedValue({ rows: [[...publicRow, '$2b$10$hash']] });

      await expect(
        service.getUserWithPasswordHashByEmail('  Alice@Example.COM '),
      ).resolves.toEqual({ ...expectedUser, passwordHash: '$2b$10$hash' });

      const { text, params } = lastQuery();
      // lower() on the column too, so it matches users_email_lower_idx.
      expect(text).toMatch(/where lower\("users"\."email"\) = \$1 limit \$2$/);
      expect(params).toEqual(['alice@example.com', 1]);
    });

    it('returns undefined instead of throwing for an unknown email', async () => {
      // AuthService relies on this to answer 401, not 404.
      await expect(
        service.getUserWithPasswordHashByEmail('nobody@example.com'),
      ).resolves.toBeUndefined();
    });
  });

  describe('createUser', () => {
    const input = {
      email: '  Alice@Example.com ',
      name: ' Alice  ',
      password: 'correct horse battery staple',
    };

    it('stores trimmed email and name with a bcrypt hash, never the password', async () => {
      query.mockResolvedValue({ rows: [publicRow] });

      await expect(service.createUser(input)).resolves.toEqual(expectedUser);

      const { text, params } = lastQuery();
      expect(text).toMatch(/^insert into "users"/);
      // The returned columns must not include the hash.
      expect(text.split('returning')[1]).not.toContain('password_hash');
      expect(params).not.toContain(input.password);
      // Case is kept: only lookups lower-case the email.
      expect(params).toContain('Alice@Example.com');
      expect(params).toContain('Alice');

      const hash = params.find(
        (p) => typeof p === 'string' && p.startsWith('$2'),
      );
      expect(bcrypt.getRounds(hash)).toBe(BCRYPT_ROUNDS);
      await expect(bcrypt.compare(input.password, hash)).resolves.toBe(true);
    });

    it('throws ConflictException when Postgres reports a unique violation', async () => {
      query.mockRejectedValue(
        Object.assign(new Error('duplicate key value'), { code: '23505' }),
      );

      const error = await service.createUser(input).catch((e) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect(error.message).toBe(
        `User with email ${input.email} already exists`,
      );
    });

    it('lets other database errors through unchanged', async () => {
      const pgError = Object.assign(new Error('connection refused'), {
        code: 'ECONNREFUSED',
      });
      query.mockRejectedValue(pgError);

      const error = await service.createUser(input).catch((e) => e);

      expect(error).not.toBeInstanceOf(ConflictException);
      // Drizzle wraps driver errors; the pg error stays as the cause.
      expect([error, error.cause]).toContain(pgError);
    });
  });
});
