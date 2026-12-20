import { sql } from 'db';
import { WorkspaceDb } from '../../../src/database/workspace-db.service.js';

// A real WorkspaceDb on a real drizzle + pg Pool. The pool never connects:
// pool.query (no transaction) and pool.connect (transactions) are stubbed, so
// the tests see every statement and which connection it went to.

const DATABASE_URL = 'postgres://app:secret@db.test:5432/app';
const WORKSPACE_ID = '6f1c2a7e-3b9d-4c3e-9a51-2d8f0e4b7c11';
const SET_WORKSPACE = "select set_config('app.workspace_id', $1, true)";

describe('WorkspaceDb', () => {
  let workspaceDb;
  let pool;
  let connection;

  const statements = (queryFn) =>
    queryFn.mock.calls.map(([config, params]) => ({ text: config.text, params }));

  beforeEach(async () => {
    vi.stubEnv('DATABASE_URL', DATABASE_URL);
    workspaceDb = new WorkspaceDb();
    pool = (await workspaceDb.runUnscoped(async (db) => db)).$client;

    connection = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      release: vi.fn(),
    };
    vi.spyOn(pool, 'connect').mockResolvedValue(connection);
    vi.spyOn(pool, 'query').mockResolvedValue({ rows: [] });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    if (!pool.ending) await pool.end();
  });

  describe('construction', () => {
    it('connects to DATABASE_URL', () => {
      expect(pool.options.connectionString).toBe(DATABASE_URL);
    });

    it.each([undefined, ''])(
      'fails fast when DATABASE_URL is %j',
      (value) => {
        vi.stubEnv('DATABASE_URL', value);

        expect(() => new WorkspaceDb()).toThrow('DATABASE_URL is not set');
      },
    );
  });

  describe('run', () => {
    it('runs fn in one transaction with the workspace set for that transaction only', async () => {
      const result = await workspaceDb.run(WORKSPACE_ID, async (tx) => {
        await tx.execute(sql`select 1`);
        return 'result';
      });

      expect(result).toBe('result');
      // Every statement on the same connection, none through the pool, so
      // the setting applies to fn's queries. The `true` makes it local to the
      // transaction, so it cannot leak to the next user of the connection.
      expect(statements(connection.query)).toEqual([
        { text: 'begin', params: [] },
        { text: SET_WORKSPACE, params: [WORKSPACE_ID] },
        { text: 'select 1', params: [] },
        { text: 'commit', params: [] },
      ]);
      expect(pool.query).not.toHaveBeenCalled();
      expect(connection.release).toHaveBeenCalledOnce();
    });

    it('rolls back, releases the connection and rethrows when fn fails', async () => {
      const failure = new Error('boom');

      await expect(
        workspaceDb.run(WORKSPACE_ID, async () => {
          throw failure;
        }),
      ).rejects.toBe(failure);

      expect(statements(connection.query).map((s) => s.text)).toEqual([
        'begin',
        SET_WORKSPACE,
        'rollback',
      ]);
      expect(connection.release).toHaveBeenCalledOnce();
    });

    it('accepts an upper-case uuid', async () => {
      const id = WORKSPACE_ID.toUpperCase();

      await workspaceDb.run(id, async () => undefined);

      expect(connection.query.mock.calls[1][1]).toEqual([id]);
    });

    it.each([
      ['undefined', undefined],
      ['null', null],
      ['a number', 42],
      ['an empty string', ''],
      ['a non-uuid', 'workspace-1'],
      ['a uuid with text after it', `${WORKSPACE_ID}' or true --`],
      ['a uuid with text before it', `x${WORKSPACE_ID}`],
      ['a uuid with a trailing newline', `${WORKSPACE_ID}\n`],
    ])(
      'rejects %s without touching the database or calling fn',
      async (_, id) => {
        const fn = vi.fn();

        await expect(workspaceDb.run(id, fn)).rejects.toThrow(
          `WorkspaceDb.run needs a workspace uuid, got ${JSON.stringify(id)}`,
        );

        expect(fn).not.toHaveBeenCalled();
        expect(pool.connect).not.toHaveBeenCalled();
        expect(pool.query).not.toHaveBeenCalled();
      },
    );
  });

  describe('runUnscoped', () => {
    it('runs fn on the pool with no transaction and no workspace', async () => {
      const result = await workspaceDb.runUnscoped(async (db) => {
        await db.execute(sql`select 1`);
        return 'result';
      });

      expect(result).toBe('result');
      expect(statements(pool.query)).toEqual([{ text: 'select 1', params: [] }]);
      expect(pool.connect).not.toHaveBeenCalled();
    });
  });

  describe('onModuleDestroy', () => {
    it('closes the pool', async () => {
      const end = vi.spyOn(pool, 'end');

      await workspaceDb.onModuleDestroy();

      expect(end).toHaveBeenCalledOnce();
      expect(pool.ending).toBe(true);
    });
  });
});
