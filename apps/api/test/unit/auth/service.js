import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { AuthService } from '../../../src/modules/auth/services/auth.service.js';

const JWT_SECRET = 'test-secret';
const PASSWORD = 'correct horse battery staple';
// UsersService hashes passwords with this cost. The dummy hash used for
// unknown emails must have the same cost, or login timing leaks which
// emails are registered.
const USERS_SERVICE_BCRYPT_ROUNDS = 10;

const user = {
  id: '6f1c2a7e-3b9d-4c3e-9a51-2d8f0e4b7c11',
  email: 'alice@example.com',
  name: 'Alice',
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

describe('AuthService', () => {
  let usersService;
  let jwtService;
  let service;
  let userWithHash;

  beforeAll(async () => {
    // Low cost keeps the suite fast; the service only compares hashes.
    userWithHash = { ...user, passwordHash: await bcrypt.hash(PASSWORD, 4) };
  });

  beforeEach(() => {
    usersService = {
      createUser: vi.fn(),
      getUserWithPasswordHashByEmail: vi.fn(),
    };
    jwtService = new JwtService({ secret: JWT_SECRET });
    service = new AuthService(usersService, jwtService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('register', () => {
    it('creates the user from the input and returns it', async () => {
      const input = { email: user.email, name: user.name, password: PASSWORD };
      usersService.createUser.mockResolvedValue(user);

      await expect(service.register(input)).resolves.toBe(user);
      expect(usersService.createUser).toHaveBeenCalledExactlyOnceWith(input);
    });

    it('lets ConflictException for a taken email reach the caller', async () => {
      const conflict = new ConflictException('taken');
      usersService.createUser.mockRejectedValue(conflict);

      await expect(
        service.register({ email: user.email, name: 'x', password: 'y' }),
      ).rejects.toBe(conflict);
    });
  });

  describe('login', () => {
    it('returns a token whose payload is exactly { sub, email } of the user', async () => {
      usersService.getUserWithPasswordHashByEmail.mockResolvedValue(
        userWithHash,
      );

      const result = await service.login({
        email: user.email,
        password: PASSWORD,
      });

      expect(Object.keys(result)).toEqual(['accessToken']);
      const payload = await jwtService.verifyAsync(result.accessToken);
      // No passwordHash, name or other user fields in the token.
      expect(payload).toEqual({
        sub: user.id,
        email: user.email,
        iat: expect.any(Number),
      });
      expect(
        usersService.getUserWithPasswordHashByEmail,
      ).toHaveBeenCalledExactlyOnceWith(user.email);
    });

    it('rejects a wrong password with UnauthorizedException and issues no token', async () => {
      usersService.getUserWithPasswordHashByEmail.mockResolvedValue(
        userWithHash,
      );
      const sign = vi.spyOn(jwtService, 'signAsync');

      const error = await service
        .login({ email: user.email, password: `${PASSWORD}!` })
        .catch((e) => e);

      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(error.message).toBe('Invalid email or password');
      expect(sign).not.toHaveBeenCalled();
    });

    it('rejects a password that matches only in its first 72 bytes', async () => {
      // 24 three-byte characters: exactly the 72 bytes bcrypt reads.
      const password72 = '€'.repeat(24);
      usersService.getUserWithPasswordHashByEmail.mockResolvedValue({
        ...user,
        passwordHash: await bcrypt.hash(password72, 4),
      });

      await expect(
        service.login({ email: user.email, password: password72 }),
      ).resolves.toHaveProperty('accessToken');
      // bcrypt alone would accept this: it ignores the extra byte.
      await expect(
        service.login({ email: user.email, password: `${password72}x` }),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    });

    it('rejects an unknown email with the same error as a wrong password', async () => {
      usersService.getUserWithPasswordHashByEmail.mockResolvedValue(undefined);
      const sign = vi.spyOn(jwtService, 'signAsync');

      const error = await service
        .login({ email: 'nobody@example.com', password: PASSWORD })
        .catch((e) => e);

      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(error.message).toBe('Invalid email or password');
      expect(error.getStatus()).toBe(401);
      expect(sign).not.toHaveBeenCalled();
    });

    it('still runs a full-cost bcrypt compare for an unknown email', async () => {
      usersService.getUserWithPasswordHashByEmail.mockResolvedValue(undefined);
      const compare = vi.spyOn(bcrypt, 'compare');

      await expect(
        service.login({ email: 'nobody@example.com', password: PASSWORD }),
      ).rejects.toThrow(UnauthorizedException);

      expect(compare).toHaveBeenCalledOnce();
      const [password, hash] = compare.mock.calls[0];
      expect(password).toBe(PASSWORD);
      // getRounds throws on a malformed hash, so this also checks the dummy
      // hash is a real bcrypt hash and not a string bcrypt rejects instantly.
      expect(bcrypt.getRounds(hash)).toBe(USERS_SERVICE_BCRYPT_ROUNDS);
      await expect(compare.mock.results[0].value).resolves.toBe(false);
    });
  });
});
