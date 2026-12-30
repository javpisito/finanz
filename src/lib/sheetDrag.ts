// Al soltar una hoja del celular, ¿se cierra o vuelve a su lugar?
// offset: cuánto bajó (px); velocity: rapidez del gesto hacia abajo (px por segundo)
export function closesSheet(offset: number, velocity: number): boolean {
  if (velocity < -100) return false
  return offset > 110 || (offset > 20 && velocity > 500)
}
