import { encryptSecret, decryptSecret } from './encryption';
import {
  generateOpaqueToken,
  generateRefreshToken,
  hashRefreshToken,
  signAccessToken,
  signChallengeToken,
  verifyAccessToken,
  verifyChallengeToken,
} from './tokens';

describe('tokens', () => {
  const secret = 'test-access-secret-with-enough-length';

  it('firma y verifica un access token', async () => {
    const token = await signAccessToken(
      { sub: 'user-1', sid: 'session-1', roles: ['ADMIN'] },
      secret,
      900,
    );

    const payload = await verifyAccessToken(token, secret);
    expect(payload).toEqual({
      sub: 'user-1',
      sid: 'session-1',
      roles: ['ADMIN'],
      type: 'access',
    });
  });

  it('rechaza un access token con otra clave', async () => {
    const token = await signAccessToken(
      { sub: 'user-1', sid: 'session-1', roles: [] },
      secret,
      900,
    );
    await expect(verifyAccessToken(token, 'otra-clave')).rejects.toThrow();
  });

  it('firma y verifica un token de desafío MFA', async () => {
    const token = await signChallengeToken('user-1', secret);
    await expect(verifyChallengeToken(token, secret)).resolves.toEqual({
      sub: 'user-1',
      type: 'mfa',
    });
  });

  it('genera refresh tokens distintos y hashes estables', () => {
    const a = generateRefreshToken();
    const b = generateRefreshToken();
    expect(a).not.toBe(b);
    expect(hashRefreshToken(a)).toBe(hashRefreshToken(a));
    expect(hashRefreshToken(a)).not.toBe(hashRefreshToken(b));
    expect(generateOpaqueToken()).not.toBe(generateOpaqueToken());
  });
});

describe('encryption', () => {
  const key = Buffer.alloc(32, 3).toString('base64');

  it('cifra y descifra un secreto', () => {
    const encrypted = encryptSecret('JBSWY3DPEHPK3PXP', key);
    expect(encrypted).not.toContain('JBSWY3DPEHPK3PXP');
    expect(decryptSecret(encrypted, key)).toBe('JBSWY3DPEHPK3PXP');
  });

  it('falla con una clave distinta', () => {
    const encrypted = encryptSecret('JBSWY3DPEHPK3PXP', key);
    const otherKey = Buffer.alloc(32, 9).toString('base64');
    expect(() => decryptSecret(encrypted, otherKey)).toThrow();
  });

  it('rechaza claves que no tengan 32 bytes', () => {
    expect(() => encryptSecret('x', Buffer.alloc(16, 1).toString('base64'))).toThrow();
  });
});
