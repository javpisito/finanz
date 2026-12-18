import { useEffect, useState } from 'react'

// top: cuánto corrió iOS la página hacia arriba; keyboard: cuánto de la pantalla tapa el teclado
export type KeyboardArea = { top: number; keyboard: number }

// En el iPhone el teclado se pone encima de la página sin achicarla, y además la corre hacia arriba.
// Solo `visualViewport` sabe cuánto queda a la vista. La altura de la pantalla se toma de
// `documentElement.clientHeight`: `innerHeight` da un valor que no sirve con el teclado abierto.
export function keyboardArea(screenHeight: number, viewport: { height: number; offsetTop: number } | null): KeyboardArea {
  if (!viewport) return { top: 0, keyboard: 0 }
  return {
    top: Math.max(0, Math.round(viewport.offsetTop)),
    keyboard: Math.max(0, Math.round(screenHeight - viewport.height)),
  }
}

function read(): KeyboardArea {
  return keyboardArea(document.documentElement.clientHeight, window.visualViewport)
}

// Medida en vivo: cambia al abrir o cerrar el teclado
export function useKeyboardArea(): KeyboardArea {
  const [area, setArea] = useState(read)

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setArea(read())
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    update()
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])

  return area
}
