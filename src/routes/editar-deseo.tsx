import { useParams } from 'react-router';

import { Card, Page, Spinner, TopBar } from '@/components/ui';
import { WishForm } from '@/components/wish-form';
import { useApp } from '@/hooks/app';
import { useWishes } from '@/hooks/data';

/** Modificar un deseo de la lista (cualquiera de los dos). */
export default function EditarDeseo() {
  const { id } = useParams();
  const { couple } = useApp();
  const wishes = useWishes(couple?.id);
  if (!wishes.data) return <Spinner />;
  const wish = wishes.data.find((w) => w.id === id);
  if (!wish)
    return (
      <Page size="lg">
        <TopBar title="Modificar deseo" close />
        <Card className="text-sm text-ink2">Este deseo ya no está en la lista.</Card>
      </Page>
    );
  return <WishForm key={wish.id} existing={wish} />;
}
