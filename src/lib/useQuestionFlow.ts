import { useCallback, useEffect, useRef, useState } from 'react'
import { nextStep } from './registerFlow'

// Pausa corta para alcanzar a ver lo elegido antes de pasar a la siguiente pregunta
const ADVANCE_MS = 200

// En qué pregunta va la ventana de registrar y cómo se mueve entre ellas
export function useQuestionFlow<S extends string>(steps: S[], calm: boolean) {
  const [position, setPosition] = useState(0)
  const [reached, setReached] = useState(0)
  const [direction, setDirection] = useState(1)
  const timer = useRef(0)
  // Una respuesta puede quitar preguntas (sin cuota no hay día de pago)
  const index = Math.min(position, steps.length - 1)

  useEffect(() => () => clearTimeout(timer.current), [])

  const goTo = useCallback(
    (target: number, furthest = reached) => {
      clearTimeout(timer.current)
      setDirection(target >= index ? 1 : -1)
      setPosition(target)
      setReached(Math.max(furthest, target))
    },
    [index, reached],
  )
  // `furthest` baja cuando lo que se acaba de cambiar obliga a repetir las preguntas siguientes
  const advance = useCallback(
    (furthest = reached) => goTo(nextStep(index, furthest, steps.length), furthest),
    [goTo, index, reached, steps.length],
  )
  const advanceSoon = useCallback(
    (furthest = reached) => {
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => advance(furthest), calm ? 0 : ADVANCE_MS)
    },
    [advance, calm, reached],
  )

  return { steps, step: steps[index], index, reached, direction, goTo, advance, advanceSoon }
}

export type QuestionFlowState<S extends string> = ReturnType<typeof useQuestionFlow<S>>
