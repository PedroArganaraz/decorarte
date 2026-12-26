import Encabezado from "@/components/layout/Encabezado"
import PiePagina from "@/components/layout/PiePagina"
import BotonWhatsapp from "@/components/layout/BotonWhatsapp"
import { getCategoriasConMateriales } from "@/lib/categorias"

export const revalidate = 1800

export default async function LayoutPublico({
  children,
}: {
  children: React.ReactNode
}) {
  const categorias = await getCategoriasConMateriales()

  return (
    <>
      <Encabezado categorias={categorias} />
      <main style={{ minHeight: "70vh" }}>
        {children}
      </main>
      <PiePagina />
      <BotonWhatsapp />
    </>
  )
}
