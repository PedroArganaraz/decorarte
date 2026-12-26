"use client"

import Link from "next/link"
import { useState, useEffect } from "react"
import IconoCarrito from "@/components/carrito/IconoCarrito"
import { crearClienteNavegador } from "@/lib/supabase/cliente"
import type { CategoriaConMateriales } from "@/lib/categorias"

const estiloItemMenu: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 400,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  textDecoration: "none",
  color: "var(--color-texto)",
  padding: "14px 8px",
  display: "block",
}

interface Props {
  categorias: CategoriaConMateriales[]
}

export default function Encabezado({ categorias }: Props) {
  const [esMobile, setEsMobile] = useState(false)
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [categoriaAbierta, setCategoriaAbierta] = useState<string | null>(null)
  const [tieneSesion, setTieneSesion] = useState(false)

  useEffect(() => {
    const checkMobile = () => setEsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  useEffect(() => {
    const supabase = crearClienteNavegador()
    supabase.auth.getSession().then(({ data }) => {
      setTieneSesion(!!data.session)
    })
  }, [])

  function cerrarMenu() {
    setMenuAbierto(false)
    setCategoriaAbierta(null)
  }

  return (
    <header style={{
      backgroundColor: "var(--color-fondo)",
      borderBottom: "0.5px solid var(--color-borde)",
      position: "sticky",
      top: 0,
      zIndex: 50,
    }}>
      {/* FILA PRINCIPAL */}
      <div style={{
        display: "grid",
        gridTemplateColumns: esMobile ? "40px 1fr 40px" : "1fr auto 1fr",
        alignItems: "center",
        padding: esMobile ? "14px 16px" : "16px 24px 12px",
      }}>
        {/* IZQUIERDA */}
        {esMobile ? (
          <button
            onClick={() => (menuAbierto ? cerrarMenu() : setMenuAbierto(true))}
            style={{
              backgroundColor: "transparent",
              border: "none",
              cursor: "pointer",
              padding: "4px",
              color: "var(--color-texto)",
              display: "flex",
              flexDirection: "column",
              gap: "5px",
              alignItems: "flex-start",
            }}
            aria-label="Menú"
            aria-expanded={menuAbierto}
          >
            <span style={{
              display: "block",
              width: "20px",
              height: "1px",
              backgroundColor: "var(--color-texto)",
              transition: "transform 0.2s",
              transform: menuAbierto ? "rotate(45deg) translate(4px, 4px)" : "none",
            }} />
            <span style={{
              display: "block",
              width: "14px",
              height: "1px",
              backgroundColor: "var(--color-texto)",
              opacity: menuAbierto ? 0 : 1,
              transition: "opacity 0.2s",
            }} />
            <span style={{
              display: "block",
              width: "20px",
              height: "1px",
              backgroundColor: "var(--color-texto)",
              transition: "transform 0.2s",
              transform: menuAbierto ? "rotate(-45deg) translate(4px, -4px)" : "none",
            }} />
          </button>
        ) : (
          <div />
        )}

        {/* LOGO CENTRADO */}
        <Link href="/" style={{ textDecoration: "none", textAlign: "center" }}>
          <span style={{
            fontFamily: "'Cormorant Garamond', serif",
            fontSize: esMobile ? "20px" : "24px",
            fontWeight: 400,
            letterSpacing: "0.2em",
            color: "var(--color-texto)",
            display: "block",
          }}>
            DECORARTE
          </span>
        </Link>

        {/* ÍCONOS DERECHA */}
        <div style={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: "12px",
        }}>
          {!esMobile && (
            <Link
              href={tieneSesion ? "/panel" : "/auth/login"}
              style={{ color: "var(--color-texto)", display: "flex", alignItems: "center" }}
              aria-label="Acceso vendedoras"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
            </Link>
          )}
          <IconoCarrito />
        </div>
      </div>

      {/* MENÚ MOBILE DESPLEGABLE */}
      {esMobile && menuAbierto && (
        <nav style={{
          borderTop: "0.5px solid var(--color-borde)",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "0",
          backgroundColor: "var(--color-fondo)",
          maxHeight: "calc(100dvh - 57px)",
          overflowY: "auto",
        }}>
          <Link href="/catalogo" onClick={cerrarMenu} style={estiloItemMenu}>
            Todos
          </Link>

          {categorias.map((cat) => {
            const abierta = categoriaAbierta === cat.id

            return (
              <div key={cat.id}>
                <div style={{ display: "flex", alignItems: "stretch" }}>
                  <Link
                    href={`/catalogo?categoria=${cat.slug}`}
                    onClick={cerrarMenu}
                    style={{ ...estiloItemMenu, flex: 1 }}
                  >
                    {cat.nombre}
                  </Link>
                  {cat.materiales.length > 0 && (
                    <button
                      onClick={() => setCategoriaAbierta(abierta ? null : cat.id)}
                      aria-label={`Ver materiales de ${cat.nombre}`}
                      aria-expanded={abierta}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: "0 16px",
                        display: "flex",
                        alignItems: "center",
                        color: "var(--color-texto)",
                      }}
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        style={{
                          opacity: 0.45,
                          transform: abierta ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 0.2s ease",
                        }}
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>
                  )}
                </div>

                {abierta && cat.materiales.map((mat) => (
                  <Link
                    key={mat.id}
                    href={`/catalogo?categoria=${cat.slug}&material=${encodeURIComponent(mat.nombre)}`}
                    onClick={cerrarMenu}
                    style={{ ...estiloItemMenu, fontSize: "12px", padding: "12px 8px 12px 24px" }}
                  >
                    {mat.nombre}
                  </Link>
                ))}
              </div>
            )
          })}

          <Link
            href={tieneSesion ? "/panel" : "/auth/login"}
            onClick={cerrarMenu}
            style={{
              ...estiloItemMenu,
              color: "var(--color-texto-muted)",
              marginTop: "8px",
              flexShrink: 0,
            }}
          >
            {tieneSesion ? "Panel" : "Vendedoras"}
          </Link>
        </nav>
      )}
    </header>
  )
}
