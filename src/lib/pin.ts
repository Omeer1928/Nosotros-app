// Bloqueo local de la app: PIN de 4 dígitos (hash SHA-256 con sal) y,
// opcionalmente, huella / Face ID mediante una passkey del dispositivo (WebAuthn).
// Es un candado de privacidad en este dispositivo; la sesión real la protege Supabase Auth.

const KEY = 'nosotros-pin';

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function hash(pin: string, salt: string) {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`)));
}

export async function savePin(pin: string) {
  const salt = crypto.randomUUID();
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await hash(pin, salt) }));
}

export async function verifyPin(pin: string) {
  const raw = localStorage.getItem(KEY);
  if (!raw) return false;
  const { salt, hash: stored } = JSON.parse(raw) as { salt: string; hash: string };
  return (await hash(pin, salt)) === stored;
}

export function clearPin() {
  localStorage.removeItem(KEY);
}

/** ¿El dispositivo tiene huella / Face ID / Windows Hello disponible para la web? */
export async function canUsePasskey() {
  if (!window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) return false;
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
}

/** Registra una passkey local y devuelve su id (se guarda en preferencias). */
export async function createPasskey(userName: string) {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Nosotros', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: userName || 'nosotros', displayName: userName || 'Nosotros' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  return cred ? b64url(cred.rawId) : null;
}

/** Pide huella / Face ID con la passkey registrada. */
export async function unlockWithPasskey(id: string) {
  try {
    const cred = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: fromB64url(id) }],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    return Boolean(cred);
  } catch {
    return false;
  }
}
