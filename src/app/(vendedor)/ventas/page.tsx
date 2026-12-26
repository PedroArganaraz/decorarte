import HistorialVentas from "@/components/ventas/HistorialVentas"
import estilos from "@/components/ventas/ventas.module.css"

export default function PaginaHistorialVentas() {
  return (
    <div className={estilos.pagina}>
      <HistorialVentas />
    </div>
  )
}
