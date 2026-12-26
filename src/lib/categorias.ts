import { cache } from "react"
import { prisma } from "@/lib/prisma"

export interface CategoriaConMateriales {
  id: string
  nombre: string
  slug: string
  materiales: { id: string; nombre: string }[]
}

// cache() evita repetir las consultas cuando el layout y la página la piden en el mismo render
export const getCategoriasConMateriales = cache(async (): Promise<CategoriaConMateriales[]> => {
  const categorias = await prisma.categoria.findMany({
    where: { activa: true },
    orderBy: { orden: "asc" },
    select: {
      id: true,
      nombre: true,
      slug: true,
      materiales: {
        select: { id: true, nombre: true },
      },
    },
  })

  return Promise.all(
    categorias.map(async (cat) => {
      const materialesConProductos = (
        await Promise.all(
          cat.materiales.map(async (mat) => {
            const count = await prisma.producto.count({
              where: {
                activo: true,
                categoriaId: cat.id,
                material: { contains: mat.nombre, mode: "insensitive" },
              },
            })
            return count > 0 ? mat : null
          })
        )
      ).filter((m): m is typeof cat.materiales[number] => m !== null)

      materialesConProductos.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
      return { ...cat, materiales: materialesConProductos }
    })
  )
})
