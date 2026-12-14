import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const PIN_HASH_KEY = 'slate_pin_hash';
const PIN_SALT_KEY = 'slate_pin_salt';
const DECOY_PIN_HASH_KEY = 'slate_decoy_pin_hash';
const DECOY_PIN_SALT_KEY = 'slate_decoy_pin_salt';

export type DigestFn = (input: string) => Promise<string>;

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function defaultDigest(input: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input);
}

export async function hashPin(
  pin: string,
  salt: string,
  digestFn: DigestFn = defaultDigest,
): Promise<string> {
  return digestFn(`slate:v1:${salt}:${pin}`);
}

export async function setPin(pin: string): Promise<void> {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN must be exactly 4 digits.');
  }
  const randomBytes = await Crypto.getRandomBytesAsync(16);
  const salt = bytesToHex(randomBytes);
  const hash = await hashPin(pin, salt);
  await SecureStore.setItemAsync(PIN_SALT_KEY, salt);
  await SecureStore.setItemAsync(PIN_HASH_KEY, hash);
}

export async function verifyPin(pin: string): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;
  const [salt, storedHash] = await Promise.all([
    SecureStore.getItemAsync(PIN_SALT_KEY),
    SecureStore.getItemAsync(PIN_HASH_KEY),
  ]);
  if (!salt || !storedHash) return false;
  const candidate = await hashPin(pin, salt);
  // Constant-time string comparison
  if (candidate.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}

export async function hasPin(): Promise<boolean> {
  const [salt, storedHash] = await Promise.all([
    SecureStore.getItemAsync(PIN_SALT_KEY),
    SecureStore.getItemAsync(PIN_HASH_KEY),
  ]);
  return Boolean(salt && storedHash);
}

export async function clearPin(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(PIN_SALT_KEY),
    SecureStore.deleteItemAsync(PIN_HASH_KEY),
  ]);
}

export async function setDecoyPin(pin: string): Promise<void> {
  if (!isValidPinFormat(pin)) {
    throw new Error('Decoy PIN must be exactly 4 digits.');
  }
  const matchesRealPin = await verifyPin(pin);
  if (matchesRealPin) {
    throw new Error('Decoy PIN must be different from your real PIN.');
  }
  const randomBytes = await Crypto.getRandomBytesAsync(16);
  const salt = bytesToHex(randomBytes);
  const hash = await hashPin(pin, salt);
  await SecureStore.setItemAsync(DECOY_PIN_SALT_KEY, salt);
  await SecureStore.setItemAsync(DECOY_PIN_HASH_KEY, hash);
}

export async function verifyDecoyPin(pin: string): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;
  const [salt, storedHash] = await Promise.all([
    SecureStore.getItemAsync(DECOY_PIN_SALT_KEY),
    SecureStore.getItemAsync(DECOY_PIN_HASH_KEY),
  ]);
  if (!salt || !storedHash) return false;
  const candidate = await hashPin(pin, salt);
  if (candidate.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}

export async function hasDecoyPin(): Promise<boolean> {
  const [salt, storedHash] = await Promise.all([
    SecureStore.getItemAsync(DECOY_PIN_SALT_KEY),
    SecureStore.getItemAsync(DECOY_PIN_HASH_KEY),
  ]);
  return Boolean(salt && storedHash);
}

export async function clearDecoyPin(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(DECOY_PIN_SALT_KEY),
    SecureStore.deleteItemAsync(DECOY_PIN_HASH_KEY),
  ]);
}
