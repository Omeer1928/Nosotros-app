import { useState, type FormEvent } from 'react';

import { IconHeart } from '@/components/icons';
import { Button, Field, Page } from '@/components/ui';
import { supabase } from '@/lib/supabase';

// Acceso sin contraseña: código de 6 dígitos al correo (Supabase Auth OTP)
export default function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clean = email.trim().toLowerCase();

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    // El correo trae un enlace (y un código si la plantilla lo incluye): ambos sirven para entrar
    const { error } = await supabase.auth.signInWithOtp({ email: clean, options: { emailRedirectTo: window.location.origin } });
    setLoading(false);
    if (error) setError(error.message);
    else setSent(true);
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: clean, token: code.trim(), type: 'email' });
    setLoading(false);
    if (error) setError('Código incorrecto o vencido');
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
          <p className="mt-4 text-[17px] leading-relaxed opacity-90">
            Propón una cita y tu pareja la acepta con un toque. Guarden cada recuerdo con fotos y nunca se olviden de una fecha importante.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-3 text-[13px] font-bold">
          {['Citas con recordatorios', 'Álbum privado', 'Lista de deseos'].map((x) => (
            <span key={x} className="rounded-full bg-white/15 px-3.5 py-2.5">{x}</span>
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
        <p className="text-sm text-muted">
          <span className="lg:hidden">Sus citas y recuerdos, en un solo lugar</span>
          <span className="hidden lg:inline">Te enviamos un enlace a tu correo. Sin contraseñas.</span>
        </p>
      </div>

      <form onSubmit={sent ? verify : send} className="mt-6 flex flex-col gap-3.5">
        <Field label="Correo" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" disabled={sent} />
        {sent ? (
          <p className="rounded-2xl bg-plum-soft px-4 py-3 text-sm text-ink2">
            Revisa tu correo y <strong>toca el enlace</strong> para entrar. Si el correo trae un código, también puedes escribirlo aquí.
          </p>
        ) : null}
        {sent ? (
          <Field
            label="Código (si te llegó uno)"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            pattern="\d{6,8}"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
          />
        ) : null}
        {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
        {sent ? (
          <Button type="submit" loading={loading} disabled={code.length < 6}>Entrar con código</Button>
        ) : (
          <Button type="submit" kind="dark" loading={loading} disabled={!clean.includes('@')}>Enviar código</Button>
        )}
        {sent ? (
          <button type="button" onClick={() => setSent(false)} className="text-center text-xs font-semibold text-muted">
            Lo enviamos a {clean}. ¿No llegó o es otro correo? Volver a intentar
          </button>
        ) : null}
      </form>
    </Page>
    </div>
  );
}
