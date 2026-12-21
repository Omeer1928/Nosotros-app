import { useEffect, useState } from 'react';

import { isIOS, isStandalone } from '@/lib/push';
import { useSettings } from '@/stores/settings';

import { IconClose, IconDownload, IconShare } from './icons';

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * Invita a instalar la app:
 * - Android / PC (Chrome, Edge): usa el botón de instalación nativo.
 * - iPhone: explica Compartir → "Agregar a pantalla de inicio" (necesario para recibir notificaciones).
 */
export function InstallBanner() {
  const dismissed = useSettings((s) => s.installDismissed);
  const dismiss = useSettings((s) => s.dismissInstall);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (dismissed || isStandalone()) return null;
  const ios = isIOS();
  if (!ios && !prompt) return null;

  return (
    <div className="flex items-start gap-3 rounded-[22px] bg-accent-soft p-4">
      <span className="mt-0.5 text-accent-fg">{ios ? <IconShare /> : <IconDownload />}</span>
      <div className="flex-1 text-sm">
        <p className="font-bold">Instala Nosotros en tu celular</p>
        {ios ? (
          <p className="mt-1 text-ink2">
            En Safari toca <strong>Compartir</strong> y luego <strong>“Agregar a pantalla de inicio”</strong>. Así se abre como app y te llegan los avisos.
          </p>
        ) : (
          <button
            type="button"
            onClick={async () => {
              await prompt?.prompt();
              setPrompt(null);
            }}
            className="mt-2 rounded-xl bg-accent px-4 py-2 font-bold text-white">
            Instalar app
          </button>
        )}
      </div>
      <button type="button" aria-label="Cerrar aviso" onClick={dismiss} className="text-muted">
        <IconClose />
      </button>
    </div>
  );
}
