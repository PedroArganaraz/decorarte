"use client"

import { useState, useEffect, useCallback } from "react"
import ModalEditarVenta, { type VentaParaEditar } from "./ModalEditarVenta"
import ModalMovimientoCaja, { type MovimientoCaja, TIPO_LABELS } from "./ModalMovimientoCaja"
import estilos from "./ventas.module.css"
import { useTamanioPantalla } from "@/hooks/useTamanioPantalla"
import { SkeletonCard, SkeletonTable, SkeletonCardMobile } from "@/components/ui/skeleton"

interface ItemVenta {
  id: string
  cantidad: number
  precioUnitario: number
  precioTotal: number
  producto: { id: string; nombre: string; slug: string }
}

type EstadoVenta = "PAGADO" | "ENTREGADO" | "PAGADO_Y_ENTREGADO" | "REGALO" | "PENDIENTE" | "PAGO_PARCIAL"

interface Venta {
  id: string
  fecha: string
  cliente: string | null
  metodoPago: "EFECTIVO" | "TRANSFERENCIA" | "EFECTIVO_Y_TRANSFERENCIA" | null
  montoEfectivo?: number | null
  montoTransferencia?: number | null
  estado: EstadoVenta
  esRegalo: boolean
  notas: string | null
  montoRecibido: number | null
  metodoVuelto: string | null
  items: ItemVenta[]
  vendedor: { nombre: string } | null
}

const ESTADO_LABELS: Record<string, string> = {
  PAGADO_Y_ENTREGADO: "Pagado y entregado",
  PAGADO: "Pagado",
  ENTREGADO: "Entregado",
  PENDIENTE: "Pendiente",
  PAGO_PARCIAL: "Pago parcial",
  REGALO: "Regalo",
}

export const ESTADO_COLORES: Record<string, string> = {
  PENDIENTE:          "var(--color-texto)",
  PAGO_PARCIAL:       "#D97706",
  ENTREGADO:          "#C0392B",
  PAGADO:             "#2980B9",
  PAGADO_Y_ENTREGADO: "#27AE60",
  REGALO:             "var(--color-texto-muted)",
}

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]

const HOY = new Date()
const ANIO_ACTUAL = HOY.getFullYear()
const ANIOS = [ANIO_ACTUAL, ANIO_ACTUAL - 1, ANIO_ACTUAL - 2]

function sumarVenta(venta: Venta) {
  return venta.items.reduce((s, i) => s + Number(i.precioTotal), 0)
}

function formatFecha(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const estiloLabel: React.CSSProperties = {
  fontSize: "10px",
  fontFamily: "'Jost', sans-serif",
  fontWeight: 500,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: "var(--color-texto-muted)",
  marginBottom: "5px",
  display: "block",
}

const estiloSelect: React.CSSProperties = {
  padding: "8px 10px",
  fontSize: "12px",
  fontFamily: "'Jost', sans-serif",
  border: "0.5px solid var(--color-borde)",
  borderRadius: 0,
  backgroundColor: "var(--color-card)",
  color: "var(--color-texto)",
  outline: "none",
  appearance: "none" as const,
  cursor: "pointer",
}

const estiloTd: React.CSSProperties = {
  padding: "12px 16px",
  verticalAlign: "middle",
}

const estiloBtnPaginacion: React.CSSProperties = {
  padding: "8px 16px",
  fontSize: "11px",
  fontFamily: "'Jost', sans-serif",
  fontWeight: 400,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  backgroundColor: "transparent",
  color: "var(--color-texto)",
  border: "0.5px solid var(--color-texto)",
  borderRadius: 0,
  cursor: "pointer",
}

const estiloBtnPaginacionDeshabilitado: React.CSSProperties = {
  padding: "8px 16px",
  fontSize: "11px",
  fontFamily: "'Jost', sans-serif",
  fontWeight: 400,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  backgroundColor: "transparent",
  color: "var(--color-texto-muted)",
  border: "0.5px solid var(--color-borde)",
  borderRadius: 0,
  cursor: "not-allowed",
  opacity: 0.45,
}

function metodoMovLabel(tipo: string, metodoPago: string | null): string {
  if (tipo === "EF_A_TRANS" || tipo === "TRANS_A_EF") return "—"
  if (!metodoPago) return tipo === "VUELTO" ? "Efectivo" : "—"
  return metodoPago === "EFECTIVO" ? "Efectivo" : metodoPago === "TRANSFERENCIA" ? "Transferencia" : metodoPago
}

const estiloBotonTarjeta: React.CSSProperties = {
  padding: "8px 14px",
  fontSize: "10px",
  fontFamily: "'Jost', sans-serif",
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  borderRadius: 0,
  cursor: "pointer",
  border: "0.5px solid var(--color-borde)",
  backgroundColor: "transparent",
  color: "var(--color-texto-muted)",
}

const estiloDatoTarjeta: React.CSSProperties = {
  fontSize: "11px",
  fontFamily: "'Jost', sans-serif",
  color: "var(--color-texto-muted)",
}

interface PropsAccionesTarjeta {
  confirmando: boolean
  procesando: boolean
  pregunta: string
  textoAccion: string
  textoProcesando: string
  estiloSecundario?: React.CSSProperties
  onEditar: () => void
  onPedirConfirmacion: () => void
  onConfirmar: () => void
  onCancelar: () => void
}

function AccionesTarjeta({
  confirmando, procesando, pregunta, textoAccion, textoProcesando, estiloSecundario,
  onEditar, onPedirConfirmacion, onConfirmar, onCancelar,
}: PropsAccionesTarjeta) {
  return (
    <div style={{ borderTop: "0.5px solid var(--color-borde)", paddingTop: "10px" }}>
      {confirmando && (
        <p style={{ ...estiloDatoTarjeta, color: "var(--color-acento)", margin: "0 0 8px" }}>{pregunta}</p>
      )}
      <div style={{ display: "flex", gap: "8px" }}>
        {confirmando ? (
          <>
            <button onClick={onConfirmar} disabled={procesando} style={{ ...estiloBotonTarjeta, border: "0.5px solid var(--color-acento)", color: "var(--color-acento)", opacity: procesando ? 0.4 : 1 }}>
              {procesando ? textoProcesando : "Confirmar"}
            </button>
            <button onClick={onCancelar} disabled={procesando} style={{ ...estiloBotonTarjeta, ...estiloSecundario, opacity: procesando ? 0.4 : 1 }}>Cancelar</button>
          </>
        ) : (
          <>
            <button onClick={onEditar} style={{ ...estiloBotonTarjeta, border: "0.5px solid var(--color-texto)", color: "var(--color-texto)" }}>Editar</button>
            <button onClick={onPedirConfirmacion} style={{ ...estiloBotonTarjeta, ...estiloSecundario }}>{textoAccion}</button>
          </>
        )}
      </div>
    </div>
  )
}

type AccionesVenta = Pick<PropsAccionesTarjeta, "confirmando" | "procesando" | "onEditar" | "onPedirConfirmacion" | "onConfirmar" | "onCancelar">

function TarjetaVenta({ venta, ...acciones }: { venta: Venta } & AccionesVenta) {
  return (
    <div style={{ backgroundColor: acciones.confirmando ? "var(--color-superficie)" : "var(--color-card)", border: "0.5px solid var(--color-borde)", padding: "14px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "6px" }}>
        <span style={estiloDatoTarjeta}>{formatFecha(venta.fecha)}</span>
        <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "18px", color: "var(--color-texto)", whiteSpace: "nowrap" }}>${sumarVenta(venta).toLocaleString("es-AR")}</span>
      </div>
      <div style={{ marginBottom: "6px" }}>
        {venta.items.map((i) => (
          <p key={i.id} style={{ fontSize: "13px", fontFamily: "'Cormorant Garamond', serif", color: "var(--color-texto)", margin: 0, overflowWrap: "anywhere" }}>
            {i.cantidad}× {i.producto.nombre}
          </p>
        ))}
      </div>
      <div style={{ display: "flex", gap: "4px 10px", flexWrap: "wrap", marginBottom: "10px" }}>
        {venta.cliente && <span style={estiloDatoTarjeta}>{venta.cliente}</span>}
        <span style={estiloDatoTarjeta}>
          {venta.metodoPago === "EFECTIVO" ? "Efectivo" : venta.metodoPago === "TRANSFERENCIA" ? "Transferencia" : venta.metodoPago === "EFECTIVO_Y_TRANSFERENCIA" ? "Efectivo + Transf." : "—"}
        </span>
        <span style={{ ...estiloDatoTarjeta, color: ESTADO_COLORES[venta.estado] ?? "var(--color-texto)", fontWeight: venta.estado === "PENDIENTE" ? 600 : undefined }}>
          {ESTADO_LABELS[venta.estado] ?? venta.estado}{venta.esRegalo && venta.estado !== "REGALO" && " · regalo"}
        </span>
      </div>
      <AccionesTarjeta {...acciones} pregunta="¿Anular? Se restaura el stock." textoAccion="Anular" textoProcesando="Anulando..." />
    </div>
  )
}

export default function HistorialVentas() {
  const [mes, setMes] = useState(HOY.getMonth())
  const [anio, setAnio] = useState(ANIO_ACTUAL)
  const [verAnioCompleto, setVerAnioCompleto] = useState(true)
  const [filtroEstado, setFiltroEstado] = useState("")
  const [ventas, setVentas] = useState<Venta[]>([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [pagina, setPagina] = useState(1)
  const [totalVentas, setTotalVentas] = useState(0)
  const [totalPaginasVentas, setTotalPaginasVentas] = useState(1)
  const [metricas, setMetricas] = useState({ totalPeriodo: 0, totalEfectivo: 0, totalTransferencia: 0 })

  const [anulando, setAnulando] = useState<string | null>(null)
  const [procesando, setProcesando] = useState<string | null>(null)
  const [errorAnular, setErrorAnular] = useState<string | null>(null)

  const [pendientes, setPendientes] = useState<Venta[]>([])
  const [cargandoPendientes, setCargandoPendientes] = useState(true)
  const [anulandoPendiente, setAnulandoPendiente] = useState<string | null>(null)
  const [procesandoPendiente, setProcesandoPendiente] = useState<string | null>(null)

  const [editandoVenta, setEditandoVenta] = useState<Venta | null>(null)
  const [tooltipVenta, setTooltipVenta] = useState<{ id: string; top: number; left: number } | null>(null)

  const [movimientos, setMovimientos] = useState<MovimientoCaja[]>([])
  const [cargandoMov, setCargandoMov] = useState(true)
  const [paginaMov, setPaginaMov] = useState(1)
  const [totalMov, setTotalMov] = useState(0)
  const [totalPaginasMov, setTotalPaginasMov] = useState(1)
  const [modalMovAbierto, setModalMovAbierto] = useState(false)
  const [editandoMov, setEditandoMov] = useState<MovimientoCaja | null>(null)
  const [eliminandoMov, setEliminandoMov] = useState<string | null>(null)
  const [procesandoMov, setProcesandoMov] = useState<string | null>(null)
  const [errorMov, setErrorMov] = useState<string | null>(null)

  const { esMobile } = useTamanioPantalla()

  const fetchVentas = useCallback(async () => {
    setCargando(true)
    setErrorCarga(null)
    const desde = verAnioCompleto
      ? new Date(anio, 0, 1).toISOString()
      : new Date(anio, mes, 1).toISOString()
    const hasta = verAnioCompleto
      ? new Date(anio, 11, 31, 23, 59, 59, 999).toISOString()
      : new Date(anio, mes + 1, 0, 23, 59, 59, 999).toISOString()
    try {
      const res = await fetch(
        `/api/ventas?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}&page=${pagina}&limit=20${filtroEstado ? `&estado=${encodeURIComponent(filtroEstado)}` : ""}`
      )
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? "Error al cargar ventas")
      setVentas(json.datos ?? [])
      setTotalVentas(json.total ?? 0)
      setTotalPaginasVentas(json.totalPaginas ?? 1)
      setMetricas({
        totalPeriodo: json.metricas?.totalPeriodo ?? 0,
        totalEfectivo: json.metricas?.totalEfectivo ?? 0,
        totalTransferencia: json.metricas?.totalTransferencia ?? 0,
      })
    } catch (e: unknown) {
      setErrorCarga(e instanceof Error ? e.message : "Error al cargar ventas")
    } finally {
      setCargando(false)
    }
  }, [mes, anio, verAnioCompleto, pagina, filtroEstado])

  const fetchMovimientos = useCallback(async () => {
    setCargandoMov(true)
    const desde = verAnioCompleto
      ? new Date(anio, 0, 1).toISOString()
      : new Date(anio, mes, 1).toISOString()
    const hasta = verAnioCompleto
      ? new Date(anio, 11, 31, 23, 59, 59, 999).toISOString()
      : new Date(anio, mes + 1, 0, 23, 59, 59, 999).toISOString()
    try {
      const res = await fetch(`/api/movimientos-caja?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}&page=${paginaMov}&limit=10`)
      const json = await res.json()
      setMovimientos(json.datos ?? [])
      setTotalMov(json.total ?? 0)
      setTotalPaginasMov(json.totalPaginas ?? 1)
    } catch {
      // silently fail
    } finally {
      setCargandoMov(false)
    }
  }, [mes, anio, verAnioCompleto, paginaMov])

  const fetchPendientes = useCallback(async () => {
    setCargandoPendientes(true)
    try {
      const res = await fetch("/api/ventas/pendientes")
      const json = await res.json()
      setPendientes(json.datos ?? [])
    } catch {
      // silently fail
    } finally {
      setCargandoPendientes(false)
    }
  }, [])

  useEffect(() => { fetchVentas() }, [fetchVentas])
  useEffect(() => { fetchMovimientos() }, [fetchMovimientos])
  useEffect(() => { fetchPendientes() }, [fetchPendientes])

  const ejecutarEliminarMov = async (id: string) => {
    setProcesandoMov(id)
    setErrorMov(null)
    try {
      const res = await fetch(`/api/movimientos-caja/${id}`, { method: "DELETE" })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? "Error al eliminar")
      setMovimientos((prev) => prev.filter((m) => m.id !== id))
      fetchVentas()
    } catch (e: unknown) {
      setErrorMov(e instanceof Error ? e.message : "Error al eliminar")
    } finally {
      setProcesandoMov(null)
      setEliminandoMov(null)
    }
  }

  const ejecutarAnular = async (id: string) => {
    setProcesando(id)
    setErrorAnular(null)
    try {
      const res = await fetch(`/api/ventas/${id}`, { method: "DELETE" })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? "Error al anular la venta")
      setVentas((prev) => prev.filter((v) => v.id !== id))
      setPendientes((prev) => prev.filter((v) => v.id !== id))
      setMovimientos((prev) => prev.filter((m) => m.ventaId !== id))
    } catch (e: unknown) {
      setErrorAnular(e instanceof Error ? e.message : "Error al anular")
    } finally {
      setProcesando(null)
    }
  }

  const ejecutarAnularPendiente = async (id: string) => {
    setProcesandoPendiente(id)
    try {
      const res = await fetch(`/api/ventas/${id}`, { method: "DELETE" })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? "Error al anular la venta")
      setPendientes((prev) => prev.filter((v) => v.id !== id))
      setVentas((prev) => prev.filter((v) => v.id !== id))
      setMovimientos((prev) => prev.filter((m) => m.ventaId !== id))
      fetchVentas()
    } catch (e: unknown) {
      setErrorAnular(e instanceof Error ? e.message : "Error al anular")
    } finally {
      setProcesandoPendiente(null)
      setAnulandoPendiente(null)
    }
  }

  const ventasFiltradas = ventas

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

      {/* LISTA PENDIENTES */}
      <div style={{ backgroundColor: "var(--color-card)", border: "0.5px solid var(--color-borde)" }}>
        <div style={{ padding: "14px 20px", borderBottom: "0.5px solid var(--color-borde)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "18px", fontWeight: 400, letterSpacing: "0.04em", color: "var(--color-texto)", margin: 0 }}>
            Lista pendientes
          </h2>
          {!cargandoPendientes && pendientes.length > 0 && (
            <span style={{ fontSize: "10px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-sutil)", letterSpacing: "0.08em" }}>
              {pendientes.length} {pendientes.length === 1 ? "pedido" : "pedidos"}
            </span>
          )}
        </div>

        {cargandoPendientes ? (
          <div style={{ padding: "20px 16px" }}>
            {esMobile ? <SkeletonCardMobile /> : <SkeletonTable cols={[50, 30, 70, 30, 35, 20, 0]} filas={2} />}
          </div>
        ) : pendientes.length === 0 ? (
          <p style={{ padding: "24px 20px", fontSize: "12px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-sutil)", margin: 0, letterSpacing: "0.04em" }}>
            No hay pedidos pendientes.
          </p>
        ) : esMobile ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "8px" }}>
            {pendientes.map((venta) => (
              <TarjetaVenta
                key={venta.id}
                venta={venta}
                confirmando={anulandoPendiente === venta.id}
                procesando={procesandoPendiente === venta.id}
                onEditar={() => setEditandoVenta(venta)}
                onPedirConfirmacion={() => setAnulandoPendiente(venta.id)}
                onConfirmar={() => ejecutarAnularPendiente(venta.id)}
                onCancelar={() => setAnulandoPendiente(null)}
              />
            ))}
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "0.5px solid var(--color-borde)" }}>
                  {["Fecha", "Cliente", "Productos", "Método", "Estado", "Total", ""].map((h) => (
                    <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: "9px", fontFamily: "'Jost', sans-serif", fontWeight: 500, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--color-texto-muted)", whiteSpace: "nowrap" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendientes.map((venta) => {
                  const esConfirmando = anulandoPendiente === venta.id
                  const esProcesando = procesandoPendiente === venta.id
                  const total = sumarVenta(venta)
                  const estadoLabel = ESTADO_LABELS[venta.estado] ?? venta.estado
                  return (
                    <tr key={venta.id} style={{ borderBottom: "0.5px solid var(--color-borde)", backgroundColor: esConfirmando ? "var(--color-superficie)" : "transparent" }}>
                      <td style={estiloTd}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto)", whiteSpace: "nowrap" }}>{formatFecha(venta.fecha)}</span></td>
                      <td style={estiloTd}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: venta.cliente ? "var(--color-texto)" : "var(--color-texto-sutil)" }}>{venta.cliente ?? "—"}</span></td>
                      <td style={estiloTd}>
                        {venta.items.map((i) => (
                          <span key={i.id} style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto)", display: "block" }}>
                            {i.cantidad}× {i.producto.nombre}
                          </span>
                        ))}
                      </td>
                      <td style={estiloTd}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto)" }}>{venta.metodoPago === "EFECTIVO" ? "Efectivo" : venta.metodoPago === "TRANSFERENCIA" ? "Transferencia" : venta.metodoPago === "EFECTIVO_Y_TRANSFERENCIA" ? "Efectivo + Transf." : "—"}</span></td>
                      <td style={estiloTd}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: ESTADO_COLORES[venta.estado] ?? "var(--color-texto)", fontWeight: venta.estado === "PENDIENTE" ? 600 : undefined }}>{estadoLabel}</span></td>
                      <td style={estiloTd}><span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "16px", fontWeight: 400, color: "var(--color-texto)", whiteSpace: "nowrap" }}>${total.toLocaleString("es-AR")}</span></td>
                      <td style={{ ...estiloTd, minWidth: "150px" }}>
                        {esConfirmando ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            <span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-acento)" }}>¿Anular? Se restaura el stock.</span>
                            <div style={{ display: "flex", gap: "6px" }}>
                              {esProcesando ? (
                                <span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-muted)" }}>Anulando...</span>
                              ) : (
                                <button onClick={() => ejecutarAnularPendiente(venta.id)} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-acento)", backgroundColor: "transparent", color: "var(--color-acento)", cursor: "pointer", borderRadius: 0 }}>Confirmar</button>
                              )}
                              <button onClick={() => setAnulandoPendiente(null)} disabled={esProcesando} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-borde)", backgroundColor: "transparent", color: "var(--color-texto-muted)", cursor: esProcesando ? "not-allowed" : "pointer", borderRadius: 0, opacity: esProcesando ? 0.4 : 1 }}>Cancelar</button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button onClick={() => setEditandoVenta(venta)} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-texto)", backgroundColor: "transparent", color: "var(--color-texto)", cursor: "pointer", borderRadius: 0 }}>Editar</button>
                            <button onClick={() => setAnulandoPendiente(venta.id)} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-borde)", backgroundColor: "transparent", color: "var(--color-texto-muted)", cursor: "pointer", borderRadius: 0 }}>Anular</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* HEADER + FILTROS */}
      <div style={{
        display: "flex",
        flexDirection: esMobile ? "column" : "row",
        justifyContent: "space-between",
        alignItems: esMobile ? "stretch" : "flex-end",
        gap: esMobile ? "12px" : "16px",
        flexWrap: "wrap",
      }}>
        {/* Título */}
        <div style={{ flexShrink: 0 }}>
          <h1 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "28px", fontWeight: 300, letterSpacing: "0.05em", color: "var(--color-texto)", margin: 0 }}>
            Ventas
          </h1>
          <p style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-muted)", marginTop: "6px", letterSpacing: "0.05em", margin: 0 }}>
            {verAnioCompleto ? String(anio) : `${MESES[mes]} ${anio}`}
          </p>
        </div>

        {/* Filtros */}
        <div style={{
          display: "flex",
          flexDirection: esMobile ? "column" : "row",
          gap: esMobile ? "10px" : "8px",
          alignItems: esMobile ? "stretch" : "flex-end",
          flexWrap: "wrap",
        }}>
          <div>
            <label style={estiloLabel}>Estado</label>
            <select
              value={filtroEstado}
              onChange={(e) => { setFiltroEstado(e.target.value); setPagina(1) }}
              style={{ ...estiloSelect, width: esMobile ? "100%" : undefined }}
            >
              <option value="">Todos los estados</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="PAGO_PARCIAL">Pago parcial</option>
              <option value="ENTREGADO">Entregado</option>
              <option value="PAGADO">Pagado</option>
              <option value="PAGADO_Y_ENTREGADO">Pagado y entregado</option>
            </select>
          </div>
          <div>
            <label style={estiloLabel}>Mes</label>
            <select
              value={mes}
              onChange={(e) => { setMes(Number(e.target.value)); setVerAnioCompleto(false); setPagina(1); setPaginaMov(1) }}
              disabled={verAnioCompleto}
              style={{ ...estiloSelect, width: esMobile ? "100%" : undefined, opacity: verAnioCompleto ? 0.4 : 1 }}
            >
              {MESES.map((m, i) => (
                <option key={i} value={i}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={estiloLabel}>Año</label>
            <select value={anio} onChange={(e) => { setAnio(Number(e.target.value)); setPagina(1); setPaginaMov(1) }} style={{ ...estiloSelect, width: esMobile ? "100%" : undefined }}>
              {ANIOS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => { setVerAnioCompleto((v) => !v); setPagina(1); setPaginaMov(1) }}
            style={{
              padding: "8px 14px",
              fontSize: "10px",
              fontFamily: "'Jost', sans-serif",
              fontWeight: verAnioCompleto ? 500 : 400,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              border: "0.5px solid var(--color-texto)",
              backgroundColor: verAnioCompleto ? "var(--color-texto)" : "transparent",
              color: verAnioCompleto ? "var(--color-card)" : "var(--color-texto)",
              cursor: "pointer",
              borderRadius: 0,
              width: esMobile ? "100%" : undefined,
            }}
          >
            {verAnioCompleto ? "Ver mes" : "Ver año completo"}
          </button>
          <a
            href="/ventas/nueva"
            style={{
              padding: "10px 20px",
              fontSize: "11px",
              fontFamily: "'Jost', sans-serif",
              fontWeight: 400,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              backgroundColor: "var(--color-texto)",
              color: "var(--color-fondo)",
              textDecoration: "none",
              display: esMobile ? "block" : "inline-block",
              width: esMobile ? "100%" : undefined,
              boxSizing: "border-box",
              textAlign: "center",
            }}
          >
            + Nueva venta
          </a>
        </div>
      </div>

      {/* TOTALES */}
      <div style={{
        display: "grid",
        gridTemplateColumns: esMobile ? "repeat(2, minmax(0, 1fr))" : "repeat(4, 1fr)",
        gap: "12px",
      }}>
        {cargando ? (
          [0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)
        ) : (
          ([
            { label: "Total período", valor: `$${metricas.totalPeriodo.toLocaleString("es-AR")}` },
            { label: "Efectivo", valor: `$${metricas.totalEfectivo.toLocaleString("es-AR")}` },
            { label: "Transferencia", valor: `$${metricas.totalTransferencia.toLocaleString("es-AR")}` },
            { label: "Transacciones", valor: String(totalVentas) },
          ] as const).map(({ label, valor }) => (
            <div key={label} style={{
              backgroundColor: "var(--color-card)",
              border: "0.5px solid var(--color-borde)",
              padding: esMobile ? "14px" : "16px 20px",
            }}>
              <p style={{
                fontSize: "9px",
                fontFamily: "'Jost', sans-serif",
                fontWeight: 500,
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                color: "var(--color-texto-muted)",
                margin: "0 0 8px",
              }}>
                {label}
              </p>
              <p style={{
                fontFamily: "'Cormorant Garamond', serif",
                fontSize: esMobile ? "20px" : "24px",
                fontWeight: 400,
                color: "var(--color-texto)",
                margin: 0,
              }}>
                {valor}
              </p>
            </div>
          ))
        )}
      </div>

      {/* ERROR ANULAR */}
      {errorAnular && (
        <p style={{
          fontSize: "11px",
          fontFamily: "'Jost', sans-serif",
          color: "var(--color-acento)",
          padding: "10px 14px",
          border: "0.5px solid var(--color-acento)",
          backgroundColor: "#fdf5f3",
          margin: 0,
        }}>
          {errorAnular}
        </p>
      )}

      {/* LISTA / TABLA */}
      {cargando ? (
        esMobile
          ? <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>{[0,1,2,3,4].map((i) => <SkeletonCardMobile key={i} />)}</div>
          : <SkeletonTable cols={[55, 30, 70, 30, 35, 20, 0]} filas={5} />
      ) : errorCarga ? (
        <p style={{ padding: "40px 0", textAlign: "center", fontSize: "13px", fontFamily: "'Jost', sans-serif", color: "var(--color-acento)", margin: 0 }}>{errorCarga}</p>
      ) : ventasFiltradas.length === 0 ? (
        <p style={{ padding: "40px 0", textAlign: "center", fontSize: "13px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-sutil)", margin: 0 }}>No hay ventas en este período.</p>
      ) : esMobile ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {ventasFiltradas.map((venta) => (
            <TarjetaVenta
              key={venta.id}
              venta={venta}
              confirmando={anulando === venta.id}
              procesando={procesando === venta.id}
              onEditar={() => setEditandoVenta(venta)}
              onPedirConfirmacion={() => { setErrorAnular(null); setAnulando(venta.id) }}
              onConfirmar={() => ejecutarAnular(venta.id)}
              onCancelar={() => setAnulando(null)}
            />
          ))}
        </div>
      ) : (
        <div style={{ backgroundColor: "var(--color-card)", border: "0.5px solid var(--color-borde)", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "0.5px solid var(--color-borde)" }}>
                {["Fecha", "Cliente", "Productos", "Método", "Estado", "Total", ""].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: "9px", fontFamily: "'Jost', sans-serif", fontWeight: 500, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--color-texto-muted)", whiteSpace: "nowrap" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ventasFiltradas.map((venta) => {
                const esConfirmando = anulando === venta.id
                const esProcesando = procesando === venta.id
                const total = sumarVenta(venta)
                const tieneVuelto = venta.montoRecibido != null && Number(venta.montoRecibido) > total + 0.01
                const vueltoMonto = tieneVuelto ? Number(venta.montoRecibido) - total : 0
                const metodoVueltoLabel = venta.metodoVuelto === "TRANSFERENCIA" ? "Transferencia" : "Efectivo"
                const resumenItems = venta.items.map((i) => `${i.cantidad}× ${i.producto.nombre}`).join(", ")
                const estadoLabel = ESTADO_LABELS[venta.estado] ?? venta.estado
                return (
                  <tr key={venta.id} style={{ borderBottom: "0.5px solid var(--color-borde)", backgroundColor: esConfirmando ? "var(--color-superficie)" : "transparent" }}>
                    <td style={estiloTd}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto)", whiteSpace: "nowrap" }}>{formatFecha(venta.fecha)}</span></td>
                    <td style={estiloTd}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: venta.cliente ? "var(--color-texto)" : "var(--color-texto-sutil)" }}>{venta.cliente ?? "—"}</span></td>
                    <td style={estiloTd}>
                      {venta.items.map((i) => (
                        <span key={i.id} style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto)", display: "block" }}>
                          {i.cantidad}× {i.producto.nombre}
                        </span>
                      ))}
                    </td>
                    <td style={estiloTd}><span style={{ fontSize: "13px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto)" }}>{venta.metodoPago === "EFECTIVO" ? "Efectivo" : venta.metodoPago === "TRANSFERENCIA" ? "Transferencia" : venta.metodoPago === "EFECTIVO_Y_TRANSFERENCIA" ? "Efectivo + Transf." : "—"}</span></td>
                    <td style={estiloTd}><span style={{ fontSize: "13px", fontFamily: "'Jost', sans-serif", color: ESTADO_COLORES[venta.estado] ?? "var(--color-texto)", fontWeight: venta.estado === "PENDIENTE" ? 600 : undefined }}>{estadoLabel}{venta.esRegalo && venta.estado !== "REGALO" && " · regalo"}</span></td>
                    <td
                      style={estiloTd}
                      onMouseEnter={(e) => {
                        if (tieneVuelto) {
                          const rect = (e.currentTarget as HTMLTableCellElement).getBoundingClientRect()
                          setTooltipVenta({ id: venta.id, top: rect.top, left: rect.left })
                        }
                      }}
                      onMouseLeave={() => setTooltipVenta(null)}
                    >
                      <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "17px", fontWeight: 400, color: "var(--color-texto)", whiteSpace: "nowrap", cursor: tieneVuelto ? "help" : "default" }}>
                        ${total.toLocaleString("es-AR")}
                        {tieneVuelto && <span style={{ fontSize: "14px", marginLeft: "5px", color: "var(--color-texto-muted)", fontFamily: "sans-serif", verticalAlign: "middle", lineHeight: 1, fontWeight: "bold" }}>ⓘ</span>}
                      </span>
                    </td>
                    <td style={{ ...estiloTd, minWidth: "160px" }}>
                      {esConfirmando ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-start" }}>
                          <span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-acento)" }}>¿Anular? Se restaura el stock.</span>
                          <div style={{ display: "flex", gap: "6px" }}>
                          {esProcesando ? (
                            <span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.08em", color: "var(--color-texto-muted)" }}>Anulando...</span>
                          ) : (
                            <button onClick={() => ejecutarAnular(venta.id)} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-acento)", backgroundColor: "transparent", color: "var(--color-acento)", cursor: "pointer", borderRadius: 0 }}>Confirmar</button>
                          )}
                          <button onClick={() => setAnulando(null)} disabled={esProcesando} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-borde)", backgroundColor: "transparent", color: "var(--color-texto-muted)", cursor: esProcesando ? "not-allowed" : "pointer", borderRadius: 0, opacity: esProcesando ? 0.4 : 1 }}>Cancelar</button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button onClick={() => setEditandoVenta(venta)} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-texto)", backgroundColor: "transparent", color: "var(--color-texto)", cursor: "pointer", borderRadius: 0 }}>Editar</button>
                          <button onClick={() => { setErrorAnular(null); setAnulando(venta.id) }} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-borde)", backgroundColor: "transparent", color: "var(--color-texto-muted)", cursor: "pointer", borderRadius: 0 }}>Anular</button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* PAGINACIÓN VENTAS */}
      {!cargando && !errorCarga && totalVentas > 0 && (
        <div className={estilos.paginacion}>
          {pagina <= 1 ? (
            <span style={estiloBtnPaginacionDeshabilitado}>← Anterior</span>
          ) : (
            <button onClick={() => setPagina((p) => p - 1)} style={estiloBtnPaginacion}>← Anterior</button>
          )}
          <span className={estilos.paginacionTexto} style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-muted)", letterSpacing: "0.06em" }}>
            Página {pagina} de {totalPaginasVentas}
            <span style={{ color: "var(--color-texto-sutil)", marginLeft: "8px" }}>({totalVentas} {totalVentas === 1 ? "venta" : "ventas"})</span>
          </span>
          {pagina >= totalPaginasVentas ? (
            <span style={estiloBtnPaginacionDeshabilitado}>Siguiente →</span>
          ) : (
            <button onClick={() => setPagina((p) => p + 1)} style={estiloBtnPaginacion}>Siguiente →</button>
          )}
        </div>
      )}

      {/* MOVIMIENTOS DE CAJA */}
      <div style={{ marginTop: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          <h2 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "20px", fontWeight: 400, letterSpacing: "0.04em", color: "var(--color-texto)", margin: 0 }}>
            Movimientos de caja
          </h2>
          <button
            onClick={() => { setEditandoMov(null); setModalMovAbierto(true) }}
            style={{ padding: "8px 16px", fontSize: "10px", fontFamily: "'Jost', sans-serif", fontWeight: 400, letterSpacing: "0.12em", textTransform: "uppercase", backgroundColor: "var(--color-texto)", color: "var(--color-fondo)", border: "none", borderRadius: 0, cursor: "pointer" }}
          >
            + Nuevo movimiento
          </button>
        </div>

        {errorMov && (
          <p style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-acento)", padding: "10px 14px", border: "0.5px solid var(--color-acento)", backgroundColor: "#fdf5f3", margin: "0 0 12px" }}>
            {errorMov}
          </p>
        )}

        {cargandoMov ? (
          esMobile ? <SkeletonCardMobile /> : <SkeletonTable cols={[45, 30, 65, 25, 0]} filas={3} />
        ) : movimientos.length === 0 ? (
          <p style={{ padding: "24px 0", textAlign: "center", fontSize: "13px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-sutil)", margin: 0 }}>No hay movimientos en este período.</p>
        ) : esMobile ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {movimientos.map((mov) => {
              const esEliminando = eliminandoMov === mov.id
              const metodo = metodoMovLabel(mov.tipo, mov.metodoPago)
              return (
                <div key={mov.id} style={{ backgroundColor: esEliminando ? "var(--color-superficie)" : mov.tipo === "INGRESO" ? "#c8e6c9" : "var(--color-card)", border: "0.5px solid var(--color-borde)", padding: "14px 16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "6px" }}>
                    <span style={{ ...estiloDatoTarjeta, color: "var(--color-texto)" }}>{new Date(mov.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })}</span>
                    <span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "18px", color: "var(--color-texto)", whiteSpace: "nowrap" }}>${Number(mov.monto).toLocaleString("es-AR")}</span>
                  </div>
                  <p style={{ ...estiloDatoTarjeta, color: "var(--color-texto)", margin: "0 0 4px" }}>
                    {TIPO_LABELS[mov.tipo] ?? mov.tipo}{metodo !== "—" && ` · ${metodo}`}
                  </p>
                  {mov.descripcion && (
                    <p style={{ ...estiloDatoTarjeta, color: "var(--color-texto)", margin: 0, overflowWrap: "anywhere" }}>{mov.descripcion}</p>
                  )}
                  <div style={{ marginTop: "10px" }}>
                    <AccionesTarjeta
                      confirmando={esEliminando}
                      procesando={procesandoMov === mov.id}
                      pregunta="¿Eliminar?"
                      textoAccion="Eliminar"
                      textoProcesando="Eliminando..."
                      estiloSecundario={{ border: "0.5px solid var(--color-texto)", color: "var(--color-texto)" }}
                      onEditar={() => { setEditandoMov(mov); setModalMovAbierto(true) }}
                      onPedirConfirmacion={() => { setErrorMov(null); setEliminandoMov(mov.id) }}
                      onConfirmar={() => ejecutarEliminarMov(mov.id)}
                      onCancelar={() => setEliminandoMov(null)}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div style={{ backgroundColor: "var(--color-card)", border: "0.5px solid var(--color-borde)", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "0.5px solid var(--color-borde)" }}>
                  {["Fecha", "Tipo", "Método", "Descripción", "Monto", ""].map((h) => (
                    <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: "9px", fontFamily: "'Jost', sans-serif", fontWeight: 500, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--color-texto-muted)", whiteSpace: "nowrap" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {movimientos.map((mov) => {
                  const esEliminando = eliminandoMov === mov.id
                  const esProcesando = procesandoMov === mov.id
                  const esIngreso = mov.tipo === "INGRESO"
                  return (
                    <tr key={mov.id} style={{ borderBottom: "0.5px solid var(--color-borde)", backgroundColor: esEliminando ? "var(--color-superficie)" : esIngreso ? "#c8e6c9" : "transparent" }}>
                      <td style={estiloTd}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto)", whiteSpace: "nowrap" }}>{new Date(mov.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })}</span></td>
                      <td style={estiloTd}><span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: esIngreso ? "var(--color-texto)" : "var(--color-texto-muted)", letterSpacing: "0.04em" }}>{TIPO_LABELS[mov.tipo] ?? mov.tipo}</span></td>
                      <td style={estiloTd}><span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-muted)", letterSpacing: "0.04em" }}>{metodoMovLabel(mov.tipo, mov.metodoPago)}</span></td>
                      <td style={{ ...estiloTd, maxWidth: "240px" }}><span style={{ fontSize: "12px", fontFamily: "'Jost', sans-serif", color: esIngreso ? "var(--color-texto)" : "var(--color-texto-sutil)", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{mov.descripcion ?? "—"}</span></td>
                      <td style={estiloTd}><span style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "17px", fontWeight: 400, color: "var(--color-texto)", whiteSpace: "nowrap" }}>${Number(mov.monto).toLocaleString("es-AR")}</span></td>
                      <td style={{ ...estiloTd, whiteSpace: "nowrap" }}>
                        {esEliminando ? (
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-acento)" }}>¿Eliminar?</span>
                            {esProcesando ? (
                              <span style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: esIngreso ? "var(--color-texto)" : "var(--color-texto-muted)" }}>Eliminando...</span>
                            ) : (
                              <button onClick={() => ejecutarEliminarMov(mov.id)} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-acento)", backgroundColor: "transparent", color: "var(--color-acento)", cursor: "pointer", borderRadius: 0 }}>Confirmar</button>
                            )}
                            <button onClick={() => setEliminandoMov(null)} disabled={esProcesando} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: `0.5px solid ${esIngreso ? "var(--color-texto)" : "var(--color-borde)"}`, backgroundColor: "transparent", color: esIngreso ? "var(--color-texto)" : "var(--color-texto-muted)", cursor: esProcesando ? "not-allowed" : "pointer", borderRadius: 0, opacity: esProcesando ? 0.4 : 1 }}>Cancelar</button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button onClick={() => { setEditandoMov(mov); setModalMovAbierto(true) }} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-texto)", backgroundColor: "transparent", color: "var(--color-texto)", cursor: "pointer", borderRadius: 0 }}>Editar</button>
                            <button onClick={() => { setErrorMov(null); setEliminandoMov(mov.id) }} style={{ padding: "4px 10px", fontSize: "10px", fontFamily: "'Jost', sans-serif", letterSpacing: "0.1em", textTransform: "uppercase", border: "0.5px solid var(--color-texto)", backgroundColor: "transparent", color: "var(--color-texto)", cursor: "pointer", borderRadius: 0 }}>Eliminar</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINACIÓN MOVIMIENTOS */}
        {!cargandoMov && totalMov > 0 && (
          <div className={estilos.paginacion} style={{ marginTop: "12px" }}>
            {paginaMov <= 1 ? (
              <span style={estiloBtnPaginacionDeshabilitado}>← Anterior</span>
            ) : (
              <button onClick={() => setPaginaMov((p) => p - 1)} style={estiloBtnPaginacion}>← Anterior</button>
            )}
            <span className={estilos.paginacionTexto} style={{ fontSize: "11px", fontFamily: "'Jost', sans-serif", color: "var(--color-texto-muted)", letterSpacing: "0.06em" }}>
              Página {paginaMov} de {totalPaginasMov}
              <span style={{ color: "var(--color-texto-sutil)", marginLeft: "8px" }}>({totalMov} {totalMov === 1 ? "movimiento" : "movimientos"})</span>
            </span>
            {paginaMov >= totalPaginasMov ? (
              <span style={estiloBtnPaginacionDeshabilitado}>Siguiente →</span>
            ) : (
              <button onClick={() => setPaginaMov((p) => p + 1)} style={estiloBtnPaginacion}>Siguiente →</button>
            )}
          </div>
        )}
      </div>

      {/* TOOLTIP VUELTO — position fixed para evitar clipping por overflow del contenedor */}
      {tooltipVenta && (() => {
        const venta = ventas.find((v) => v.id === tooltipVenta.id)
        if (!venta) return null
        const total = sumarVenta(venta)
        const vueltoMonto = Number(venta.montoRecibido) - total
        const metodoVueltoLabel = venta.metodoVuelto === "TRANSFERENCIA" ? "Transferencia" : "Efectivo"
        return (
          <div style={{
            position: "fixed",
            bottom: `calc(100vh - ${tooltipVenta.top}px + 4px)`,
            left: tooltipVenta.left,
            zIndex: 1000,
            backgroundColor: "var(--color-card)",
            border: "0.5px solid var(--color-borde)",
            boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
            padding: "10px 14px",
            minWidth: "210px",
            fontFamily: "'Jost', sans-serif",
            pointerEvents: "none",
          }}>
            <p style={{ fontSize: "11px", color: "var(--color-texto-muted)", margin: "0 0 5px", letterSpacing: "0.02em" }}>
              Recibido:{" "}
              <span style={{ color: "var(--color-texto)", fontFamily: "'Cormorant Garamond', serif", fontSize: "14px" }}>
                ${Number(venta.montoRecibido).toLocaleString("es-AR")}
              </span>
            </p>
            <p style={{ fontSize: "11px", color: "var(--color-texto-muted)", margin: "0 0 5px", letterSpacing: "0.02em" }}>
              Vuelto ({metodoVueltoLabel}):{" "}
              <span style={{ color: "var(--color-acento)", fontFamily: "'Cormorant Garamond', serif", fontSize: "14px" }}>
                −${vueltoMonto.toLocaleString("es-AR")}
              </span>
            </p>
            <p style={{ fontSize: "11px", color: "var(--color-texto-muted)", margin: 0, borderTop: "0.5px solid var(--color-borde)", paddingTop: "5px", marginTop: "1px", letterSpacing: "0.02em" }}>
              Neto:{" "}
              <span style={{ color: "var(--color-texto)", fontFamily: "'Cormorant Garamond', serif", fontSize: "14px" }}>
                ${total.toLocaleString("es-AR")}
              </span>
            </p>
          </div>
        )
      })()}

      {editandoVenta && (
        <ModalEditarVenta
          venta={editandoVenta as VentaParaEditar}
          onCerrar={() => setEditandoVenta(null)}
          onGuardada={(actualizada) => {
            setVentas((prev) =>
              prev.map((v) =>
                v.id === actualizada.id
                  ? { ...v, ...actualizada, estado: actualizada.estado as EstadoVenta, vendedor: v.vendedor }
                  : v
              )
            )
            setEditandoVenta(null)
            fetchVentas()
            fetchPendientes()
          }}
        />
      )}

      {modalMovAbierto && (
        <ModalMovimientoCaja
          movimiento={editandoMov}
          onCerrar={() => { setModalMovAbierto(false); setEditandoMov(null) }}
          onGuardado={(guardado) => {
            if (editandoMov) {
              setMovimientos((prev) => prev.map((m) => m.id === guardado.id ? guardado : m))
            } else {
              setMovimientos((prev) => [guardado, ...prev])
            }
            setModalMovAbierto(false)
            setEditandoMov(null)
            fetchVentas()
          }}
        />
      )}
    </div>
  )
}
