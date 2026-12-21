/** Une clases de Tailwind ignorando valores vacíos. */
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
