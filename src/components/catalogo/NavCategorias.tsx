import { getCategoriasConMateriales } from "@/lib/categorias"
import NavCategoriasCliente from "./NavCategoriasCliente"

interface Props {
  categoriaActiva?: string
  materialActivo?: string
  todosActivo?: boolean
}

export default async function NavCategorias({ categoriaActiva, materialActivo, todosActivo }: Props) {
  const categoriasConFiltro = await getCategoriasConMateriales()

  return (
    <NavCategoriasCliente
      categorias={categoriasConFiltro}
      categoriaActiva={categoriaActiva}
      materialActivo={materialActivo}
      todosActivo={todosActivo}
    />
  )
}
