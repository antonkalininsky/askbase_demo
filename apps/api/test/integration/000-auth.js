import bcrypt from 'bcrypt';
import { createDb, ilike, users } from 'db';

// Runs against the API and database started with `docker compose up`.
// Every user this file creates has an email on a domain unique to the run,
// and afterAll deletes them all.

const API_URL = process.env.API_URL ?? 'http://localhost:3001';
// The table owner, like the seed: it reads password hashes and deletes rows.
const DATABASE_ADMIN_URL =
  process.env.DATABASE_ADMIN_URL ?? 'postgres://app:app@127.0.0.1:5433/app';

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const DOMAIN = `auth-it-${RUN}.test`;
const email = (local) => `${local}@${DOMAIN}`;

// Seeded with an empty password hash: nobody may log in as this user.
const SEED_USER_EMAIL = 'owner@acme.test';

const UNAUTHORIZED = {
  statusCode: 401,
  error: 'Unauthorized',
  message: 'Invalid email or password',
};

async function post(route, body) {
  const res = await fetch(`${API_URL}/v1/auth/${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

function decodeJwt(token) {
  const [header, payload] = token
    .split('.')
    .slice(0, 2)
    .map((part) => JSON.parse(Buffer.from(part, 'base64url').toString()));
  return { header, payload };
}

describe('AuthController (integration)', () => {
  let db;

  const findUsers = (address) =>
    db.select().from(users).where(ilike(users.email, address));

  beforeAll(() => {
    db = createDb(DATABASE_ADMIN_URL);
  });

  afterAll(async () => {
    await db.delete(users).where(ilike(users.email, `%@${DOMAIN}`));
    await db.$client.end();
  });

  describe('POST /v1/auth/register', () => {
    it('answers 201 with the public user and stores trimmed fields and a bcrypt hash', async () => {
      const password = 'correct horse battery staple';

      const res = await post('register', {
        email: `  ${email('Alice')} `,
        name: '  Alice Liddell ',
        password,
      });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        success: true,
        data: {
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          email: email('Alice'),
          name: 'Alice Liddell',
          createdAt: expect.any(String),
        },
      });
      expect(new Date(res.body.data.createdAt).getTime()).not.toBeNaN();

      const [row] = await findUsers(email('Alice'));
      expect(row).toMatchObject({
        id: res.body.data.id,
        email: email('Alice'),
        name: 'Alice Liddell',
      });
      expect(row.passwordHash).not.toContain(password);
      await expect(bcrypt.compare(password, row.passwordHash)).resolves.toBe(
        true,
      );
    });

    it('answers 409 for an email that differs only in case, and keeps one user', async () => {
      const first = await post('register', {
        email: email('bob'),
        name: 'Bob',
        password: 'password-1',
      });
      expect(first.status).toBe(201);

      const second = await post('register', {
        email: email('BOB').toUpperCase(),
        name: 'Other Bob',
        password: 'password-2',
      });

      expect(second.status).toBe(409);
      expect(second.body).toMatchObject({ statusCode: 409, error: 'Conflict' });
      const rows = await findUsers(email('bob'));
      expect(rows).toHaveLength(1);
      expect(rows[0].name).toBe('Bob');
    });

    it('accepts a password of exactly 72 bytes and logs in with it', async () => {
      // 24 three-byte characters: 72 bytes, but only 24 characters.
      const password = '€'.repeat(24);

      const registered = await post('register', {
        email: email('euro72'),
        name: 'Euro',
        password,
      });
      expect(registered.status).toBe(201);

      const login = await post('login', { email: email('euro72'), password });
      expect(login.status).toBe(200);
    });

    const valid = { name: 'Valid Name', password: 'long-enough' };
    it.each([
      [
        'an invalid email',
        { ...valid, email: 'not-an-email' },
        'email must be an email',
      ],
      [
        'a blank name',
        { ...valid, email: email('blank-name'), name: '   ' },
        'name should not be empty',
      ],
      [
        'a name over 100 characters',
        { ...valid, email: email('long-name'), name: 'n'.repeat(101) },
        'name must be shorter than or equal to 100 characters',
      ],
      [
        'a password under 8 characters',
        { ...valid, email: email('short-pw'), password: '1234567' },
        'password must be longer than or equal to 8 characters',
      ],
      [
        // 25 characters but 75 bytes: a character-based limit would pass it,
        // and bcrypt would silently ignore the last 3 bytes.
        'a password over 72 bytes',
        { ...valid, email: email('long-pw'), password: '€'.repeat(25) },
        'password must be at most 72 bytes',
      ],
      [
        'a non-string password',
        { ...valid, email: email('number-pw'), password: 12345678 },
        'password must be a string',
      ],
      [
        'a field the client must not set',
        {
          ...valid,
          email: email('mass-assign'),
          id: '00000000-0000-4000-8000-000000000999',
        },
        'property id should not exist',
      ],
    ])('answers 400 for %s and creates no user', async (_, body, message) => {
      const res = await post('register', body);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain(message);
      if (typeof body.email === 'string') {
        await expect(findUsers(body.email)).resolves.toHaveLength(0);
      }
    });
  });

  describe('POST /v1/auth/login', () => {
    const password = 'login-password';
    let user;

    beforeAll(async () => {
      const res = await post('register', {
        email: email('Carol'),
        name: 'Carol',
        password,
      });
      expect(res.status).toBe(201);
      user = res.body.data;
    });

    it('answers 200 with an access token for the user that expires in an hour', async () => {
      const res = await post('login', { email: email('Carol'), password });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: { accessToken: expect.any(String) },
      });
      const { header, payload } = decodeJwt(res.body.data.accessToken);
      expect(header.alg).toBe('HS256');
      expect(payload).toEqual({
        sub: user.id,
        email: user.email,
        iat: expect.any(Number),
        exp: expect.any(Number),
      });
      expect(payload.exp - payload.iat).toBe(3600);
    });

    it('matches the email ignoring case and surrounding spaces', async () => {
      const res = await post('login', {
        email: `  ${email('Carol').toUpperCase()} `,
        password,
      });

      expect(res.status).toBe(200);
      // The token carries the stored email, not what was typed.
      expect(decodeJwt(res.body.data.accessToken).payload.email).toBe(
        user.email,
      );
    });

    it('answers a wrong password and an unknown email with the same 401', async () => {
      const wrongPassword = await post('login', {
        email: email('Carol'),
        password: `${password}!`,
      });
      const unknownEmail = await post('login', {
        email: email('nobody'),
        password,
      });

      expect(wrongPassword).toEqual({ status: 401, body: UNAUTHORIZED });
      expect(unknownEmail).toEqual(wrongPassword);
    });

    it('answers 401, not 400, for a password shorter than registration allows', async () => {
      // Login has no length rules, so old passwords keep working if they change.
      const res = await post('login', { email: email('Carol'), password: 'x' });

      expect(res).toEqual({ status: 401, body: UNAUTHORIZED });
    });

    it('rejects a password that matches only in its first 72 bytes', async () => {
      // bcrypt ignores bytes after the 72nd. Register refuses such passwords;
      // login must not accept one either.
      const password72 = 'p'.repeat(72);
      const registered = await post('register', {
        email: email('dave'),
        name: 'Dave',
        password: password72,
      });
      expect(registered.status).toBe(201);

      const res = await post('login', {
        email: email('dave'),
        password: `${password72}-anything`,
      });

      expect(res.status).toBe(401);
    });

    it('does not let anyone log in as a seeded user without a password', async () => {
      const [seeded] = await findUsers(SEED_USER_EMAIL);
      expect(seeded?.passwordHash).toBe('');

      const res = await post('login', {
        email: SEED_USER_EMAIL,
        password: 'any-password',
      });

      expect(res).toEqual({ status: 401, body: UNAUTHORIZED });
    });

    it.each([
      [
        'a missing password',
        { email: 'x@y.test' },
        'password should not be empty',
      ],
      [
        'an empty password',
        { email: 'x@y.test', password: '' },
        'password should not be empty',
      ],
      [
        'a blank email',
        { email: '   ', password: 'secret' },
        'email should not be empty',
      ],
      [
        'a non-string email',
        { email: 42, password: 'secret' },
        'email must be a string',
      ],
      [
        'an unknown field',
        { email: 'x@y.test', password: 'secret', remember: true },
        'property remember should not exist',
      ],
    ])('answers 400 for %s', async (_, body, message) => {
      const res = await post('login', body);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain(message);
    });
  });
});
