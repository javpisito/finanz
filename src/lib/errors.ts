// Texto del error para mostrar al usuario
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}
