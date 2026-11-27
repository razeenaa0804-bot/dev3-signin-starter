
import crypto from 'node:crypto';
import { authenticator } from 'otplib';

// Allow a small time difference between the authenticator app
// and the server (one 30-second interval either side).
authenticator.options = {
  ...authenticator.options,
  window: 1
};

export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

const encryptionKeyHex = process.env.TOTP_ENCRYPTION_KEY;

if (!encryptionKeyHex || !/^[a-fA-F0-9]{64}$/.test(encryptionKeyHex)) {
  throw new Error(
    'TOTP_ENCRYPTION_KEY must be a 64-character hexadecimal key in server/.env'
  );
}

const encryptionKey = Buffer.from(encryptionKeyHex, 'hex');

export function encryptSecret(secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv);

  const encrypted = Buffer.concat([
    cipher.update(secret, 'utf8'),
    cipher.final()
  ]);

  const authTag = cipher.getAuthTag();

  return [
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted.toString('hex')
  ].join(':');
}

export function decryptSecret(value) {
  const [ivHex, authTagHex, encryptedHex] = value.split(':');

  if (!ivHex || !authTagHex || !encryptedHex) {
    throw new Error('Invalid encrypted secret');
  }

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    encryptionKey,
    Buffer.from(ivHex, 'hex')
  );

  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  return Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, 'hex')),
    decipher.final()
  ]).toString('utf8');
}

export function generateTotpSecret() {
  return authenticator.generateSecret();
}

export function verifyTotp(secret, code) {
  if (!/^\d{6}$/.test(String(code))) {
    return false;
  }

  return authenticator.check(String(code), secret);
}

export function generateRecoveryCodes(count = 8) {
  return Array.from({ length: count }, () =>
    crypto.randomBytes(5).toString('hex').toUpperCase()
  );
}
