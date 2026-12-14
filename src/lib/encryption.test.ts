import { describe, it, expect } from 'vitest';
import { encrypt, decrypt } from './encryption';

/**
 * Same rationale as `password.test.ts`'s BCRYPT_TEST_TIMEOUT: these bodies do
 * real crypto work, and vitest's 5s default is sized for ordinary assertion
 * logic. Under CPU contention a single encrypt/decrypt has been measured past
 * 5s ("should handle special characters" hit 6.0s), which makes the suite a
 * load canary rather than a correctness check. 30s is headroom for load
 * without masking a genuine hang — if these time out at 30s, investigate.
 */
const ENCRYPTION_TEST_TIMEOUT = 30_000;

describe('encryption', () => {
  it('should encrypt and decrypt a string correctly', () => {
    const original = 'sk-test-api-key-1234567890';
    const encrypted = encrypt(original);

    // Encrypted value should be different from original
    expect(encrypted).not.toBe(original);

    // Should be a base64 string
    expect(() => Buffer.from(encrypted, 'base64')).not.toThrow();

    // Decrypt should return original
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(original);
  }, ENCRYPTION_TEST_TIMEOUT);

  it('should produce different ciphertexts for the same plaintext', () => {
    const plaintext = 'my-secret-key';
    const encrypted1 = encrypt(plaintext);
    const encrypted2 = encrypt(plaintext);

    // Each encryption should produce different output (different salt/IV)
    expect(encrypted1).not.toBe(encrypted2);

    // Both should decrypt to the same value
    expect(decrypt(encrypted1)).toBe(plaintext);
    expect(decrypt(encrypted2)).toBe(plaintext);
  }, ENCRYPTION_TEST_TIMEOUT);

  it('should handle empty string', () => {
    const encrypted = encrypt('');
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe('');
  }, ENCRYPTION_TEST_TIMEOUT);

  it('should handle special characters', () => {
    const special = '!@#$%^&*()_+-=[]{}|;:,.<>?/~`\n\t"\'';
    const encrypted = encrypt(special);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(special);
  }, ENCRYPTION_TEST_TIMEOUT);

  it('should handle long strings', () => {
    const long = 'a'.repeat(10000);
    const encrypted = encrypt(long);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(long);
  }, ENCRYPTION_TEST_TIMEOUT);

  it('should handle unicode characters', () => {
    const unicode = 'こんにちは世界 🌍 — API key: sk-αβγδε';
    const encrypted = encrypt(unicode);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(unicode);
  }, ENCRYPTION_TEST_TIMEOUT);

  it('should throw on corrupted ciphertext', () => {
    expect(() => decrypt('not-valid-base64!!!')).toThrow('Decryption failed');
  }, ENCRYPTION_TEST_TIMEOUT);

  it('should throw on tampered ciphertext', () => {
    const encrypted = encrypt('secret');
    // Tamper with the middle of the ciphertext
    const buffer = Buffer.from(encrypted, 'base64');
    buffer[50] = buffer[50] ^ 0xff; // flip some bits
    const tampered = buffer.toString('base64');

    expect(() => decrypt(tampered)).toThrow('Decryption failed');
  }, ENCRYPTION_TEST_TIMEOUT);
});
