// ¿Pantalla de celular? Misma frontera que el prefijo `max-lg:` de Tailwind (menos de 1024 px).
// Solo para textos: el diseño se adapta con CSS.
export const PHONE = typeof window !== 'undefined' && window.matchMedia('(max-width: 1023.98px)').matches
