// Resumen del mes en Inicio: cuánto de lo que te entró ya gastaste
export interface MonthSummary {
  // Porcentaje gastado de lo que entró, redondeado y con tope en 100 (para la barra)
  percent: number
  // 'none' = no ha entrado plata; 'under' = te queda; 'over' = gastaste más de lo que te entró
  kind: 'none' | 'under' | 'over'
  // Lo que entró menos lo que gastaste (negativo si te pasaste)
  left: number
}

export function monthSummary(income: number, expense: number): MonthSummary {
  const left = income - expense
  if (income <= 0) return { percent: 0, kind: 'none', left }
  if (expense > income) return { percent: 100, kind: 'over', left }
  return { percent: Math.round((expense / income) * 100), kind: 'under', left }
}
