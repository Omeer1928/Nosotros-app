import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { useApp } from '@/hooks/app';
import { useSignedUrls, useUpdateProfile } from '@/hooks/data';
import { AVATARS_BUCKET } from '@/lib/supabase';

import { IconCamera } from './icons';
import { Avatar, Button, Field, Page, Steps, TopBar } from './ui';

/** Datos personales: paso 1 del registro y "Mis datos" en Perfil. */
export function ProfileForm({ onboarding }: { onboarding?: boolean }) {
  const navigate = useNavigate();
  const { userId, me } = useApp();
  const update = useUpdateProfile(userId);
  const current = useSignedUrls(AVATARS_BUCKET, [me?.avatar_path]);
  const [name, setName] = useState(me?.full_name ?? '');
  const [nickname, setNickname] = useState(me?.nickname ?? '');
  const [birthday, setBirthday] = useState(me?.birthday ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    update.mutate(
      { full_name: name.trim(), nickname: nickname.trim() || null, birthday: birthday || null, avatar: file },
      { onSuccess: () => !onboarding && navigate(-1), onError: (err) => setError(err.message) },
    );
  };

  return (
    <Page className="md:max-w-md">
      {onboarding ? <Steps current={1} /> : <TopBar title="Mis datos" />}
      {onboarding ? (
        <div>
          <p className="text-[13px] font-semibold text-accent-fg">Paso 1 de 3</p>
          <h1 className="mt-1.5 text-[28px] leading-tight font-extrabold tracking-tight">Cuéntanos de ti</h1>
          <p className="mt-1.5 text-sm text-muted">Tu pareja verá estos datos en su perfil.</p>
        </div>
      ) : null}

      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex cursor-pointer items-center gap-4">
          <span className="relative">
            <Avatar name={name || '+'} src={preview ?? (me?.avatar_path ? current.data?.[me.avatar_path] : null)} size={76} />
            <span className="absolute -right-0.5 -bottom-0.5 flex size-7 items-center justify-center rounded-full border-[3px] border-bg bg-inverse text-white">
              <IconCamera size={13} />
            </span>
          </span>
          <span>
            <span className="block text-[15px] font-bold">Foto de perfil</span>
            <span className="text-[13px] text-muted">Toca para subir una foto</span>
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setFile(f);
              setPreview(URL.createObjectURL(f));
            }}
          />
        </label>

        <Field label="Nombre" required minLength={2} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ana Torres" />
        <Field label="¿Cómo te dice tu pareja?" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Ej. Anita" />
        <Field label="Cumpleaños" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} />

        {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
        <Button type="submit" kind="dark" loading={update.isPending} disabled={name.trim().length < 2}>
          {onboarding ? 'Continuar' : 'Guardar'}
        </Button>
      </form>
    </Page>
  );
}
