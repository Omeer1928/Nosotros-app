import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { Button, Field, Page, TopBar } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { supabase } from '@/lib/supabase';

/** Se llega desde el enlace "crear contraseña nueva" del correo (se abre en el navegador). */
export default function NuevaClave() {
  const { userId } = useApp();
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (password !== password2) return setError('Las contraseñas no coinciden.');
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) setError(error.message);
    else setDone(true);
  };

  if (!userId)
    return (
      <Page size="md" className="min-h-dvh justify-center">
        <p role="alert" className="text-center text-sm text-ink2">El enlace venció o ya se usó. Pide uno nuevo desde "¿Olvidaste tu contraseña?".</p>
        <Link to="/login" className="mx-auto py-2 text-sm font-bold text-accent-fg">Ir a entrar</Link>
      </Page>
    );

  return (
    <Page size="md">
      <TopBar title="Contraseña nueva" />
      {done ? (
        <div className="flex flex-col gap-4">
          <p role="status" className="rounded-2xl bg-plum-soft px-4 py-3 text-sm text-ink2">
            Listo, tu contraseña cambió. Si usas la app instalada, ábrela y entra con tu correo y la contraseña nueva.
          </p>
          <Link to="/" className="mx-auto py-2 text-sm font-bold text-accent-fg">Seguir aquí</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
          <Field label="Contraseña nueva" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres" />
          <Field label="Repítela" type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} />
          {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
          <Button type="submit" loading={loading}>Guardar contraseña</Button>
        </form>
      )}
    </Page>
  );
}
