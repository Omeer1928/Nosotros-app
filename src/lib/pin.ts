import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

// El PIN nunca se guarda en texto plano: se guarda sal + SHA-256 en el llavero del sistema.
const KEY_HASH = 'nosotros.pin.hash';
const KEY_SALT = 'nosotros.pin.salt';

async function hash(pin: string, salt: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function savePin(pin: string) {
  const salt = Crypto.randomUUID();
  await SecureStore.setItemAsync(KEY_SALT, salt);
  await SecureStore.setItemAsync(KEY_HASH, await hash(pin, salt));
}

export async function verifyPin(pin: string) {
  const [salt, stored] = await Promise.all([
    SecureStore.getItemAsync(KEY_SALT),
    SecureStore.getItemAsync(KEY_HASH),
  ]);
  if (!salt || !stored) return false;
  return (await hash(pin, salt)) === stored;
}

export async function clearPin() {
  await SecureStore.deleteItemAsync(KEY_SALT);
  await SecureStore.deleteItemAsync(KEY_HASH);
}

export async function canUseBiometrics() {
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}

export async function unlockWithBiometrics() {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Abrir Nosotros',
    cancelLabel: 'Usar PIN',
    disableDeviceFallback: true,
  });
  return res.success;
}
