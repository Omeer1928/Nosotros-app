import { beforeEach, describe, expect, it, vi } from 'vitest';

// localStorage mínimo para Node
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
});

const { clearPin, savePin, verifyPin } = await import('./pin');
const { inactiveFor, touchActivity } = await import('@/stores/settings');

beforeEach(() => store.clear());

describe('PIN', () => {
  it('sin PIN guardado nada lo abre', async () => {
    expect(await verifyPin('1234')).toBe(false);
  });

  it('acepta el PIN correcto y rechaza los demás', async () => {
    await savePin('2580');
    expect(await verifyPin('2580')).toBe(true);
    for (const wrong of ['0000', '2581', '258', '25800', '', '0852']) expect(await verifyPin(wrong)).toBe(false);
  });

  it('no guarda el PIN en texto plano', async () => {
    await savePin('2580');
    const raw = store.get('nosotros-pin')!;
    expect(raw).not.toContain('2580');
    expect(JSON.parse(raw).hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('cada vez usa una sal distinta', async () => {
    await savePin('1111');
    const a = JSON.parse(store.get('nosotros-pin')!);
    await savePin('1111');
    const b = JSON.parse(store.get('nosotros-pin')!);
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
    expect(await verifyPin('1111')).toBe(true);
  });

  it('cambiar el PIN invalida el anterior', async () => {
    await savePin('1111');
    await savePin('2222');
    expect(await verifyPin('1111')).toBe(false);
    expect(await verifyPin('2222')).toBe(true);
  });

  it('quitar el PIN lo borra', async () => {
    await savePin('1111');
    clearPin();
    expect(await verifyPin('1111')).toBe(false);
  });
});

describe('Tiempo de inactividad para el bloqueo', () => {
  it('sin actividad registrada cuenta como mucho tiempo', () => {
    expect(inactiveFor()).toBeGreaterThan(60 * 60_000);
  });
  it('tras usar la app el tiempo vuelve a casi cero', () => {
    touchActivity();
    expect(inactiveFor()).toBeLessThan(1000);
  });
  it('respeta el tiempo transcurrido', () => {
    store.set('nosotros-last-active', String(Date.now() - 6 * 60_000));
    expect(inactiveFor()).toBeGreaterThanOrEqual(6 * 60_000);
  });
});
