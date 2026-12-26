import DashboardReportes from "@/components/reportes/DashboardReportes"
import estilos from "@/components/reportes/reportes.module.css"

export default function PaginaReportes() {
  return (
    <div className={estilos.pagina}>
      <DashboardReportes />
    </div>
  )
}
