import { Navigate, useParams } from 'react-router';

import { MemoryForm } from '@/components/memory-form';
import { Spinner } from '@/components/ui';
import { useApp } from '@/hooks/app';
import { useMemory } from '@/hooks/data';

/** Editar un recuerdo: solo quien lo creó (la base de datos también lo impide). */
export default function EditarRecuerdo() {
  const { id = '' } = useParams();
  const { userId } = useApp();
  const q = useMemory(id);
  if (!q.data) return <Spinner />;
  if (q.data.memory.created_by !== userId) return <Navigate to={`/recuerdo/${id}`} replace />;
  return <MemoryForm key={q.data.memory.id} existing={q.data.memory} />;
}
