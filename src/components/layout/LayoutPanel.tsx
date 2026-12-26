"use client"

import { useTamanioPantalla } from "@/hooks/useTamanioPantalla"
import { useState, useEffect } from "react"
import SidebarPanel from "./SidebarPanel"
import estilos from "./LayoutPanel.module.css"

const STORAGE_KEY = "panel-sidebar-colapsado"

export default function LayoutPanel({ children }: { children: React.ReactNode }) {
  const { esMobile } = useTamanioPantalla()
  const [sidebarAbierto, setSidebarAbierto] = useState(false)
  const [montado, setMontado] = useState(false)
  const [colapsado, setColapsado] = useState(() => {
    if (typeof window !== "undefined") {
      try { return localStorage.getItem(STORAGE_KEY) === "true" } catch {}
    }
    return false
  })

  useEffect(() => {
    setMontado(true)
  }, [])

  const colapsadoReal = montado ? colapsado : false

  const toggleColapso = () => {
    setColapsado((prev) => {
      const nuevo = !prev
      try { localStorage.setItem(STORAGE_KEY, String(nuevo)) } catch {}
      return nuevo
    })
  }

  const clasesSidebar = [
    estilos.sidebar,
    colapsadoReal && estilos.sidebarColapsado,
    sidebarAbierto && estilos.sidebarAbierto,
  ].filter(Boolean).join(" ")

  return (
    <div className={estilos.contenedor}>
      {/* OVERLAY MOBILE */}
      {sidebarAbierto && (
        <div className={estilos.overlay} onClick={() => setSidebarAbierto(false)} />
      )}

      {/* SIDEBAR WRAPPER — controla ancho y transición */}
      <div className={clasesSidebar}>
        <SidebarPanel
          onCerrar={() => setSidebarAbierto(false)}
          colapsado={!esMobile && colapsadoReal}
          onToggleColapso={esMobile ? () => setSidebarAbierto(false) : toggleColapso}
        />
      </div>

      {/* CONTENIDO PRINCIPAL — se ajusta automáticamente con flex */}
      <main className={estilos.contenido}>
        <button
          className={estilos.botonMenu}
          onClick={() => setSidebarAbierto(true)}
          aria-label="Abrir menú"
        >
          <span style={{ display: "block", width: "20px", height: "1px", backgroundColor: "var(--color-texto)" }} />
          <span style={{ display: "block", width: "14px", height: "1px", backgroundColor: "var(--color-texto)" }} />
          <span style={{ display: "block", width: "20px", height: "1px", backgroundColor: "var(--color-texto)" }} />
        </button>
        {children}
      </main>
    </div>
  )
}
