import { useQueryClient } from '@tanstack/react-query';
import QrScanner from 'qr-scanner';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button, Card, Field, Page, Steps } from '@/components/ui';
import { cx } from '@/lib/cx';
import { createPairCode, redeemPairCode } from '@/hooks/data';

const PREFIX = 'nosotros:vincular:';
const TTL = 600;

export default function Vincular() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'mine' | 'scan'>('mine');
  const [code, setCode] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [left, setLeft] = useState(TTL);
  const [round, setRound] = useState(0);
  const [manual, setManual] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const busy = useRef(false);

  // Genera un código al entrar y cada vez que vence
  useEffect(() => {
    let alive = true;
    createPairCode()
      .then(async (c) => {
        if (!alive) return;
        setCode(c);
        setLeft(TTL);
        setQr(await QRCode.toDataURL(PREFIX + c, { margin: 1, width: 440, color: { dark: '#1f1a1c', light: '#ffffff' } }));
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      alive = false;
    };
  }, [round]);

  useEffect(() => {
    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          setRound((r) => r + 1);
          return TTL;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const redeem = async (raw: string) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    try {
      await redeemPairCode(raw.replace(PREFIX, ''));
      await qc.invalidateQueries({ queryKey: ['couple'] });
      navigate('/seguridad/pin?registro=1', { replace: true });
    } catch (e) {
      setError((e as Error).message.includes('expired') ? 'El código no es válido o ya venció' : (e as Error).message);
    } finally {
      setTimeout(() => (busy.current = false), 1500);
    }
  };

  const share = async () => {
    if (!code) return;
    const text = `Vinculémonos en Nosotros con el código ${code}`;
    if (navigator.share) await navigator.share({ text, url: location.origin }).catch(() => {});
    else {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    }
  };

  return (
    <Page className="md:max-w-md">
      <Steps current={2} />
      <div>
        <p className="text-[13px] font-semibold text-accent-fg">Paso 2 de 3</p>
        <h1 className="mt-1.5 text-[28px] leading-tight font-extrabold tracking-tight">Vincula a tu pareja</h1>
        <p className="mt-1.5 text-sm text-muted">Que escanee tu código desde su celular, o escanea el suyo.</p>
      </div>

      <div className="flex rounded-[14px] bg-soft p-1" role="tablist">
        {(['mine', 'scan'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cx('h-10 flex-1 rounded-[11px] text-sm', tab === t ? 'bg-surface font-bold shadow-card dark:shadow-none' : 'font-semibold text-muted')}>
            {t === 'mine' ? 'Mi código' : 'Escanear'}
          </button>
        ))}
      </div>

      {tab === 'mine' ? (
        <>
          <Card className="flex flex-col items-center gap-4 rounded-[28px] p-6">
            <div className="rounded-2xl bg-white p-3">
              {qr ? <img src={qr} alt={`Código QR para vincular: ${code}`} className="size-[210px]" /> : <div className="size-[210px] animate-pulse rounded-xl bg-soft" />}
            </div>
            <div className="text-center">
              <p className="text-xs text-muted">O comparte este código</p>
              <p className="mt-1 text-2xl font-extrabold tracking-[0.12em] select-all">{code ?? '…'}</p>
            </div>
            <div className="flex w-full gap-2.5">
              <Button
                kind="soft"
                className="h-[46px] text-sm"
                onClick={async () => {
                  if (code) await navigator.clipboard.writeText(code);
                  setCopied(true);
                }}>
                {copied ? 'Copiado' : 'Copiar'}
              </Button>
              <Button kind="soft" className="h-[46px] text-sm" onClick={share}>Compartir</Button>
            </div>
          </Card>
          <p className="flex items-center justify-center gap-2 text-sm text-muted">
            <span className="size-2 animate-pulse rounded-full bg-accent" />
            Esperando a tu pareja… vence en {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </p>
        </>
      ) : (
        <>
          <Scanner onResult={(text) => text.startsWith(PREFIX) && redeem(text)} />
          <Field label="O escribe el código" value={manual} onChange={(e) => setManual(e.target.value.toUpperCase())} placeholder="AMOR-4821" autoCapitalize="characters" />
          <Button disabled={manual.trim().length < 6} onClick={() => redeem(manual)}>Vincular</Button>
        </>
      )}
      {error ? <p role="alert" className="text-center text-sm font-semibold text-red-text">{error}</p> : null}
    </Page>
  );
}

/** Lector de QR con la cámara trasera (funciona en Chrome, Safari y Edge). */
function Scanner({ onResult }: { onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const cb = useRef(onResult);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    cb.current = onResult;
  });

  useEffect(() => {
    if (!video.current) return;
    const scanner = new QrScanner(video.current, (r) => cb.current(r.data), {
      preferredCamera: 'environment',
      highlightScanRegion: true,
      returnDetailedScanResult: true,
    });
    scanner.start().catch(() => setDenied(true));
    return () => scanner.destroy();
  }, []);

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-[28px] bg-inverse">
      <video ref={video} className="size-full object-cover" muted playsInline />
      {denied ? (
        <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-white">
          No pudimos usar la cámara. Revisa el permiso del navegador o escribe el código abajo.
        </p>
      ) : null}
    </div>
  );
}
