/** Mensajes de la base de datos → texto para la persona */
export function pairError(message: string) {
  if (message.includes('too many')) return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
  if (message.includes('already paired')) return 'Tu cuenta ya está vinculada con alguien.';
  if (message.includes('expired') || message.includes('used')) return 'El código no es válido o ya venció. Pide uno nuevo.';
  if (message.includes('fetch') || message.includes('network')) return 'Sin conexión. Revisa tu internet.';
  return 'No se pudo vincular. Inténtalo otra vez.';
}
