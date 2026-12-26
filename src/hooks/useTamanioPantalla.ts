"use client"

import { useSyncExternalStore } from "react"

// El servidor no conoce el ancho real. React usa este valor también en la primera pasada
// del cliente, para que la hidratación coincida, y enseguida vuelve a renderizar con el real.
const ANCHO_SERVIDOR = 1200

function suscribir(alCambiar: () => void) {
  window.addEventListener("resize", alCambiar)
  return () => window.removeEventListener("resize", alCambiar)
}

export function useTamanioPantalla() {
  const ancho = useSyncExternalStore(
    suscribir,
    () => window.innerWidth,
    () => ANCHO_SERVIDOR
  )

  return {
    esMobile: ancho < 768,
    esTablet: ancho >= 768 && ancho < 1024,
    esDesktop: ancho >= 1024,
    ancho,
  }
}
