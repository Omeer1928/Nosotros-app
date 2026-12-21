import { IconHeart } from '@/components/icons';
import { Card, Page } from '@/components/ui';

/** Se muestra solo si faltan las variables de Supabase (.env.local o Vercel). */
export default function Setup() {
  return (
    <Page className="min-h-dvh justify-center md:max-w-md">
      <span className="flex size-16 items-center justify-center rounded-3xl bg-accent text-white">
        <IconHeart size={30} filled />
      </span>
      <h1 className="text-2xl font-extrabold">Falta conectar Supabase</h1>
      <Card className="text-sm leading-relaxed">
        Crea el archivo <code className="rounded bg-soft px-1">.env.local</code> (copia <code className="rounded bg-soft px-1">.env.example</code>) con
        <code className="mt-2 block rounded bg-soft p-2 text-xs">VITE_SUPABASE_URL=…<br />VITE_SUPABASE_PUBLISHABLE_KEY=…</code>
        y reinicia <code className="rounded bg-soft px-1">npm run dev</code>. En Vercel, agrégalas en Settings → Environment Variables.
      </Card>
    </Page>
  );
}
