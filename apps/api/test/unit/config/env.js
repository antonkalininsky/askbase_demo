import { validateEnv } from '@/config/env.js';

const DATABASE_URL = 'postgres://app_user:db-password@db.test:5432/app';
const JWT_SECRET = 'jwt-secret-value';
const VALID = { DATABASE_URL, JWT_SECRET, PORT: '4000' };

const without = (key) => {
  const { [key]: _omitted, ...rest } = VALID;
  return rest;
};

const errorOf = (raw) => {
  try {
    validateEnv(raw);
  } catch (error) {
    return error;
  }
  throw new Error('validateEnv did not throw');
};

describe('validateEnv', () => {
  it('returns the declared variables with PORT as a number', () => {
    expect(validateEnv(VALID)).toEqual({
      DATABASE_URL,
      JWT_SECRET,
      PORT: 4000,
    });
  });

  it('defaults PORT to 3001', () => {
    expect(validateEnv(without('PORT')).PORT).toBe(3001);
  });

  it('ignores and drops variables it does not declare', () => {
    const env = validateEnv({ ...VALID, PATH: '/usr/bin', HOME: '/root' });

    expect(Object.keys(env).sort()).toEqual([
      'DATABASE_URL',
      'JWT_SECRET',
      'PORT',
    ]);
  });

  it.each(['DATABASE_URL', 'JWT_SECRET'])('fails when %s is missing', (key) => {
    expect(() => validateEnv(without(key))).toThrow(key);
  });

  it.each(['DATABASE_URL', 'JWT_SECRET'])('fails when %s is empty', (key) => {
    expect(() => validateEnv({ ...VALID, [key]: '' })).toThrow(key);
  });

  it.each(['1', '65535'])('accepts PORT %j', (port) => {
    expect(validateEnv({ ...VALID, PORT: port }).PORT).toBe(Number(port));
  });

  it.each(['', 'abc', '0', '-1', '65536', '3001.5'])(
    'fails when PORT is %j',
    (port) => {
      expect(() => validateEnv({ ...VALID, PORT: port })).toThrow('PORT');
    },
  );

  it('names every invalid variable in one error', () => {
    const { message } = errorOf({ PORT: 'abc' });

    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('JWT_SECRET');
    expect(message).toContain('PORT');
  });

  it('does not put values in the error', () => {
    const { message } = errorOf({ ...VALID, PORT: 'not-a-port' });

    expect(message).toContain('PORT');
    expect(message).not.toContain('not-a-port');
    expect(message).not.toContain('db-password');
    expect(message).not.toContain(JWT_SECRET);
  });
});
