import { useState, type FormEvent } from 'react';

import { IconHeart } from '@/components/icons';
import { Button, Field, Page } from '@/components/ui';
import { cx } from '@/lib/cx';
import { supabase } from '@/lib/supabase';

type Mode = 'entrar' | 'crear' | 'olvide';

/** Mensajes de Supabase Auth → texto claro */
function authError(message: string) {
  if (/invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos.';
  if (/already registered|already been registered/i.test(message)) return 'Ese correo ya tiene una cuenta. Entra con tu contraseña.';
  if (/email not confirmed/i.test(message)) return 'Esta cuenta aún no confirmó su correo. Pídele al administrador que desactive la confirmación de correo en Supabase.';
  if (/password.*(at least|short|weak)/i.test(message)) return 'La contraseña es muy débil: usa al menos 8 caracteres.';
  if (/rate limit|too many/i.test(message)) return 'Demasiados intentos. Espera unos minutos.';
  if (/fetch|network/i.test(message)) return 'Sin conexión. Revisa tu internet.';
  return message;
}

// Acceso con correo y contraseña: funciona igual en el navegador y en la app instalada
// (no depende de abrir un enlace del correo, que en el celular se abre en el navegador y no en la app).
export default function Login() {
  const [mode, setMode] = useState<Mode>('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const clean = email.trim().toLowerCase();
  const go = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!clean.includes('@')) return setError('Escribe tu correo.');
    if (mode === 'olvide') {
      setLoading(true);
      const { error } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo: `${window.location.origin}/nueva-clave` });
      setLoading(false);
      if (error) return setError(authError(error.message));
      return setNotice('Te enviamos un correo con un enlace para crear una contraseña nueva. Ábrelo, cámbiala y luego vuelve aquí a entrar.');
    }
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (mode === 'crear' && password !== password2) return setError('Las contraseñas no coinciden.');

    setLoading(true);
    if (mode === 'entrar') {
      const { error } = await supabase.auth.signInWithPassword({ email: clean, password });
      setLoading(false);
      if (error) setError(authError(error.message));
      return;
    }
    const { data, error } = await supabase.auth.signUp({ email: clean, password });
    setLoading(false);
    if (error) return setError(authError(error.message));
    // Si Supabase todavía pide confirmar el correo no hay sesión: se avisa
    if (!data.session) setNotice('Cuenta creada. Supabase pide confirmar el correo: revisa tu bandeja y luego entra con tu contraseña.');
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-2">
      {/* Solo en PC: panel de marca a la izquierda */}
      <section className="relative hidden flex-col justify-between gap-10 overflow-hidden bg-accent p-14 text-white lg:flex">
        <IconHeart filled size={520} className="pointer-events-none absolute -right-28 -bottom-28 opacity-[0.08]" />
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white text-accent">
            <IconHeart filled size={20} />
          </span>
          <span className="text-[22px] font-extrabold">Nosotros</span>
        </div>
        <div className="relative max-w-[480px]">
          <h2 className="text-[52px] leading-[1.05] font-extrabold tracking-tight">Sus citas, sus fotos y sus planes, en un solo lugar.</h2>
          <p className="mt-4 text-[17px] leading-relaxed">
            Propón una cita y tu pareja la acepta con un toque. Guarden cada recuerdo con fotos y nunca se olviden de una fecha importante.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-3 text-[13px] font-bold">
          {['Citas con recordatorios', 'Álbum privado', 'Lista de deseos'].map((x) => (
            <span key={x} className="rounded-full bg-black/15 px-3.5 py-2.5">{x}</span>
          ))}
        </div>
      </section>

    <Page size="md" className="min-h-dvh justify-center lg:px-14">
      <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
        <span className="flex size-[72px] items-center justify-center rounded-3xl bg-accent text-white shadow-float lg:hidden">
          <IconHeart size={34} filled />
        </span>
        <h1 className="text-[32px] font-extrabold tracking-tight">
          <span className="lg:hidden">Nosotros</span>
          <span className="hidden lg:inline">Entrar</span>
        </h1>
        <p className="text-sm text-muted">Sus citas y recuerdos, en un solo lugar</p>
      </div>

      {mode !== 'olvide' ? (
        <div className="mt-6 flex rounded-[14px] bg-soft p-1" role="tablist" aria-label="Entrar o crear cuenta">
          {(['entrar', 'crear'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => go(m)}
              className={cx('h-10 flex-1 rounded-[11px] text-sm', mode === m ? 'bg-surface font-bold text-ink shadow-card' : 'font-semibold text-muted')}>
              {m === 'entrar' ? 'Entrar' : 'Crear cuenta'}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-6 text-sm text-ink2">Escribe tu correo y te enviaremos un enlace para crear una contraseña nueva.</p>
      )}

      <form onSubmit={submit} className="mt-4 flex flex-col gap-3.5" noValidate>
        <Field label="Correo" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
        {mode !== 'olvide' ? (
          <div className="relative">
            <Field
              label="Contraseña"
              type={show ? 'text' : 'password'}
              autoComplete={mode === 'crear' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'crear' ? 'Mínimo 8 caracteres' : ''}
              style={{ paddingRight: 84 }}
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 bottom-1.5 flex h-9 items-center rounded-lg px-2.5 text-xs font-bold text-accent-fg">
              {show ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        ) : null}
        {mode === 'crear' ? (
          <Field label="Repite la contraseña" type={show ? 'text' : 'password'} autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} />
        ) : null}

        {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
        {notice ? <p role="status" className="rounded-2xl bg-plum-soft px-4 py-3 text-sm text-ink2">{notice}</p> : null}

        <Button type="submit" kind={mode === 'entrar' ? 'primary' : 'dark'} loading={loading}>
          {mode === 'entrar' ? 'Entrar' : mode === 'crear' ? 'Crear cuenta' : 'Enviar enlace'}
        </Button>
        {mode === 'entrar' ? (
          <button type="button" onClick={() => go('olvide')} className="min-h-9 text-center text-xs font-semibold text-muted">¿Olvidaste tu contraseña?</button>
        ) : mode === 'olvide' ? (
          <button type="button" onClick={() => go('entrar')} className="min-h-9 text-center text-xs font-semibold text-muted">Volver a entrar</button>
        ) : null}
      </form>
    </Page>
    </div>
  );
}
