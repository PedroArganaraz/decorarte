// scripts/comprimir-imagenes-decorarte.mjs  (versión DECORARTE, segunda pasada: PNG pesados)
//
// Respalda, comprime y (opcionalmente) restaura los PNG pesados del bucket "productos" de DECORARTE.
// Se ejecuta en TU computadora, desde la raíz del repositorio de Decorarte.
//
// Por qué existe:
//   La primera pasada (octubre) recomprimió los PNG como PNG y casi no bajaron de peso (3,06 -> 2,92 MB).
//   Esta pasada los convierte a WebP. Para NO cambiar ninguna URL ni tocar la base de datos, el archivo
//   conserva su ruta y su nombre (".png") y se sube con contentType "image/webp". El navegador decide
//   cómo decodificar la imagen por el Content-Type, no por la extensión de la URL.
//   Las imágenes de la carpeta hero/ se limitan a 2000 px de ancho (el resto, a 1600 px).
//
// Uso:
//   node scripts/comprimir-imagenes-decorarte.mjs respaldar   [--limite=N]
//   node scripts/comprimir-imagenes-decorarte.mjs comprimir   [--limite=N]
//   node scripts/comprimir-imagenes-decorarte.mjs subir       [--limite=N]
//   node scripts/comprimir-imagenes-decorarte.mjs restaurar   [--limite=N]
//
// Flujo:
//   1. respaldar  -> descarga los PNG pesados a ./respaldo-imagenes/png-a-webp/originales
//   2. comprimir  -> genera versiones livianas en ./respaldo-imagenes/png-a-webp/comprimidas (NO toca Supabase)
//   3. subir      -> sobrescribe en Supabase cada archivo con su versión comprimida (misma ruta)
//   4. restaurar  -> vuelve a subir los originales de los archivos que fueron comprimidos
//
// Usa una subcarpeta propia (png-a-webp) para no mezclarse con el respaldo de octubre, que queda intacto.
//
// Requiere: npm i sharp @supabase/supabase-js dotenv
// Variables de entorno (.env.local o .env):
//   NEXT_PUBLIC_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY   (nunca la subas a git)

import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

dotenv.config({ path: ".env.local" });
dotenv.config();

// ---------- Configuración ----------
const BUCKET = "productos";
const REF_REQUERIDO = "kyoeykdmuckgvqknlflz"; // referencia del proyecto Decorarte: este script SOLO opera sobre él
const DIR_RAIZ = "./respaldo-imagenes/png-a-webp"; // subcarpeta propia: no se mezcla con el respaldo de octubre
const DIR_ORIGINALES = path.join(DIR_RAIZ, "originales");
const DIR_COMPRIMIDAS = path.join(DIR_RAIZ, "comprimidas");
const EXTENSIONES_A_PROCESAR = [".png"]; // solo PNG: los JPG y WebP ya pasaron por la compresión anterior
const ANCHO_MAXIMO = 1600; // px
const ANCHO_MAXIMO_HERO = 2000; // px, para las imágenes de la carpeta hero/
const anchoMaximoPara = (ruta) => (ruta.startsWith("hero/") ? ANCHO_MAXIMO_HERO : ANCHO_MAXIMO);
const CALIDAD = 82; // 1-100
const UMBRAL_KB = 300; // archivos ya livianos y chicos no se tocan
const CACHE_SUBIDA = "604800"; // 7 días, en segundos

const TIPOS_MIME_POR_FORMATO = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

// ---------- Argumentos ----------
const [comando, ...resto] = process.argv.slice(2);
// Solo se acepta --limite=N con N entero positivo (cualquier otra cosa aborta, para no procesar todo por error)
for (const argumento of resto) {
  if (!/^--limite=[1-9][0-9]*$/.test(argumento)) {
    console.error(`Argumento no válido: "${argumento}". Usá --limite=N, con N entero positivo (ej.: --limite=3).`);
    process.exit(1);
  }
}
const argumentoLimite = resto.find((a) => a.startsWith("--limite="));
const LIMITE = argumentoLimite ? Number(argumentoLimite.split("=")[1]) : Infinity;

// ---------- Utilidades ----------
let clienteSupabase = null;
function obtenerCliente() {
  if (clienteSupabase) return clienteSupabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local / .env"
    );
  }
  // Protección: este script SOLO opera sobre el proyecto de Decorarte
  if (!url.includes(REF_REQUERIDO)) {
    throw new Error(
      "La URL de Supabase NO es la de Decorarte. Este script es solo para Decorarte (ejecutalo desde su repositorio). Abortando."
    );
  }
  console.log(`Proyecto de Supabase: ${new URL(url).host}  (Decorarte)\n`);
  clienteSupabase = createClient(url, clave, { auth: { persistSession: false } });
  return clienteSupabase;
}

const extension = (ruta) => path.extname(ruta).toLowerCase();
const esAProcesar = (ruta) => EXTENSIONES_A_PROCESAR.includes(extension(ruta));
const mb = (bytes) => (bytes / 1024 / 1024).toFixed(2);

// El tipo MIME se decide por el CONTENIDO real del archivo, no por su extensión
async function tipoMimeReal(buffer) {
  const { format } = await sharp(buffer).metadata();
  const tipo = TIPOS_MIME_POR_FORMATO[format];
  if (!tipo) throw new Error(`Formato de imagen no soportado: ${format}`);
  return tipo;
}

async function existe(ruta) {
  try {
    await fs.access(ruta);
    return true;
  } catch {
    return false;
  }
}

// Lista recursivamente los archivos del bucket
async function listarArchivosRemotos(prefijo = "") {
  const supabase = obtenerCliente();
  const archivos = [];
  let desplazamiento = 0;
  const TAMANO_PAGINA = 100;

  while (true) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefijo, {
      limit: TAMANO_PAGINA,
      offset: desplazamiento,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    if (!data || data.length === 0) break;

    for (const item of data) {
      const ruta = prefijo ? `${prefijo}/${item.name}` : item.name;
      if (item.id === null) {
        // es una carpeta
        archivos.push(...(await listarArchivosRemotos(ruta)));
      } else {
        archivos.push({ ruta, bytes: item.metadata?.size ?? 0 });
      }
    }
    if (data.length < TAMANO_PAGINA) break;
    desplazamiento += TAMANO_PAGINA;
  }
  return archivos;
}

// Lista recursivamente los archivos de una carpeta local, con rutas relativas (estilo bucket)
async function listarArchivosLocales(directorioBase, subruta = "") {
  const actual = path.join(directorioBase, subruta);
  if (!(await existe(actual))) return [];
  const entradas = await fs.readdir(actual, { withFileTypes: true });
  const archivos = [];
  for (const entrada of entradas) {
    const relativa = subruta ? `${subruta}/${entrada.name}` : entrada.name;
    if (entrada.isDirectory()) {
      archivos.push(...(await listarArchivosLocales(directorioBase, relativa)));
    } else if (esAProcesar(entrada.name)) {
      const { size } = await fs.stat(path.join(directorioBase, relativa));
      archivos.push({ ruta: relativa, bytes: size });
    }
  }
  return archivos;
}

const masPesadosPrimero = (a, b) => b.bytes - a.bytes;

// ---------- Comandos ----------
async function respaldar() {
  const supabase = obtenerCliente();
  console.log("Listando archivos del bucket...");
  const remotos = (await listarArchivosRemotos())
    .filter((a) => esAProcesar(a.ruta) && a.bytes > UMBRAL_KB * 1024)
    .sort(masPesadosPrimero)
    .slice(0, LIMITE);

  const totalMb = mb(remotos.reduce((suma, a) => suma + a.bytes, 0));
  console.log(`${remotos.length} imágenes a respaldar (~${totalMb} MB de descarga)\n`);

  let descargadas = 0;
  let yaExistentes = 0;
  const fallidas = [];

  for (const [indice, archivo] of remotos.entries()) {
    const destino = path.join(DIR_ORIGINALES, archivo.ruta);
    try {
      if (await existe(destino)) {
        yaExistentes++;
        continue;
      }
      const { data, error } = await supabase.storage.from(BUCKET).download(archivo.ruta);
      if (error) throw error;
      await fs.mkdir(path.dirname(destino), { recursive: true });
      await fs.writeFile(destino, Buffer.from(await data.arrayBuffer()));
      descargadas++;
      console.log(`[${indice + 1}/${remotos.length}] ✓ ${archivo.ruta} (${mb(archivo.bytes)} MB)`);
    } catch (error) {
      fallidas.push(archivo.ruta);
      console.error(`✗ ${archivo.ruta}: ${error.message ?? error}`);
    }
  }

  console.log(
    `\nListo. Descargadas: ${descargadas} | Ya respaldadas: ${yaExistentes} | Fallidas: ${fallidas.length}`
  );
  if (fallidas.length > 0) console.log("Podés volver a correr 'respaldar': retoma lo que falta.");
  console.log(`Respaldo en: ${path.resolve(DIR_ORIGINALES)}`);
}

async function comprimir() {
  const originales = (await listarArchivosLocales(DIR_ORIGINALES))
    .sort(masPesadosPrimero)
    .slice(0, LIMITE);

  if (originales.length === 0) {
    console.log("No hay originales respaldados. Corré primero: respaldar");
    return;
  }

  let totalAntes = 0;
  let totalDespues = 0;
  let comprimidas = 0;
  let omitidas = 0;
  const reporte = [];

  for (const [indice, original] of originales.entries()) {
    const rutaOrigen = path.join(DIR_ORIGINALES, original.ruta);
    const rutaDestino = path.join(DIR_COMPRIMIDAS, original.ruta);

    try {
      const entrada = await fs.readFile(rutaOrigen);
      const metadatos = await sharp(entrada).metadata();

      // Ya es liviana y chica: no se toca
      if (original.bytes <= UMBRAL_KB * 1024 && (metadatos.width ?? 0) <= anchoMaximoPara(original.ruta)) {
        omitidas++;
        reporte.push({ ruta: original.ruta, estado: "omitida (ya liviana)", antes: original.bytes });
        continue;
      }

      // rotate() aplica la orientación EXIF; resize limita el ancho sin agrandar (hero/ a 2000 px, el resto a 1600 px)
      const base = sharp(entrada).rotate().resize({ width: anchoMaximoPara(original.ruta), withoutEnlargement: true });

      let procesador;
      let formatoSalida;
      switch (metadatos.format) {
        case "png":
          // PNG -> WebP: conserva la transparencia (alphaQuality 100)
          procesador = base.webp({ quality: CALIDAD, alphaQuality: 100, effort: 4 });
          formatoSalida = "webp";
          break;
        case "jpeg":
          procesador = base.jpeg({ quality: CALIDAD, mozjpeg: true });
          formatoSalida = "jpeg";
          break;
        case "webp":
          procesador = base.webp({ quality: CALIDAD });
          formatoSalida = "webp";
          break;
        default:
          omitidas++;
          reporte.push({ ruta: original.ruta, estado: `omitida (formato ${metadatos.format})`, antes: original.bytes });
          continue;
      }

      const salida = await procesador.toBuffer();

      // Verificación: el resultado debe poder leerse y tener el formato esperado
      const verificacion = await sharp(salida).metadata();
      if (verificacion.format !== formatoSalida) {
        throw new Error(`el resultado salió como ${verificacion.format} y se esperaba ${formatoSalida}`);
      }

      // Si no mejora, se deja el original tal cual
      if (salida.length >= original.bytes) {
        omitidas++;
        reporte.push({ ruta: original.ruta, estado: "omitida (no mejora)", antes: original.bytes });
        continue;
      }

      await fs.mkdir(path.dirname(rutaDestino), { recursive: true });
      await fs.writeFile(rutaDestino, salida);

      comprimidas++;
      totalAntes += original.bytes;
      totalDespues += salida.length;
      reporte.push({
        ruta: original.ruta,
        estado: "comprimida",
        formato: formatoSalida,
        antes: original.bytes,
        despues: salida.length,
      });
      console.log(
        `[${indice + 1}/${originales.length}] ${original.ruta}: ${mb(original.bytes)} MB -> ${mb(salida.length)} MB`
      );
    } catch (error) {
      omitidas++;
      reporte.push({ ruta: original.ruta, estado: `error: ${error.message ?? error}`, antes: original.bytes });
      console.error(`✗ ${original.ruta}: ${error.message ?? error}`);
    }
  }

  await fs.mkdir(DIR_RAIZ, { recursive: true });
  await fs.writeFile(path.join(DIR_RAIZ, "reporte.json"), JSON.stringify(reporte, null, 2));

  console.log(`\nComprimidas: ${comprimidas} | Omitidas: ${omitidas}`);
  console.log(`Peso de las comprimidas: ${mb(totalAntes)} MB -> ${mb(totalDespues)} MB`);
  console.log(`Revisá las imágenes en: ${path.resolve(DIR_COMPRIMIDAS)}`);
  console.log("OJO: llevan extensión .png pero el contenido es WebP; algunos visores locales podrían no abrirlas.");
  console.log("Para verlas cómodas, renombrá una copia a .webp. Supabase NO fue modificado. Para aplicar: subir");
}

async function subir() {
  const supabase = obtenerCliente();
  const comprimidas = (await listarArchivosLocales(DIR_COMPRIMIDAS)).slice(0, LIMITE);

  if (comprimidas.length === 0) {
    console.log("No hay imágenes comprimidas. Corré primero: comprimir");
    return;
  }

  let subidas = 0;
  let omitidas = 0;
  let fallidas = 0;

  for (const [indice, archivo] of comprimidas.entries()) {
    // Seguridad: nunca se sobrescribe si no existe el respaldo del original
    const rutaRespaldo = path.join(DIR_ORIGINALES, archivo.ruta);
    if (!(await existe(rutaRespaldo))) {
      omitidas++;
      console.error(`⚠ ${archivo.ruta}: sin respaldo del original, se omite`);
      continue;
    }

    try {
      const contenido = await fs.readFile(path.join(DIR_COMPRIMIDAS, archivo.ruta));
      const tipo = await tipoMimeReal(contenido); // image/webp para los PNG convertidos
      const { error } = await supabase.storage.from(BUCKET).upload(archivo.ruta, contenido, {
        contentType: tipo,
        upsert: true, // misma ruta y mismo nombre: la URL no cambia
        cacheControl: CACHE_SUBIDA,
      });
      if (error) throw error;
      subidas++;
      console.log(`[${indice + 1}/${comprimidas.length}] ✓ ${archivo.ruta} (${tipo})`);
    } catch (error) {
      fallidas++;
      console.error(`✗ ${archivo.ruta}: ${error.message ?? error}`);
    }
  }

  console.log(`\nListo. Subidas: ${subidas} | Omitidas: ${omitidas} | Fallidas: ${fallidas}`);
  console.log("Para volver atrás: restaurar");
}

async function restaurar() {
  const supabase = obtenerCliente();
  // Se restauran solo los archivos que fueron comprimidos (los que están en "comprimidas")
  const modificadas = (await listarArchivosLocales(DIR_COMPRIMIDAS)).slice(0, LIMITE);

  if (modificadas.length === 0) {
    console.log("No hay nada para restaurar.");
    return;
  }

  let restauradas = 0;
  let fallidas = 0;

  for (const [indice, archivo] of modificadas.entries()) {
    const rutaRespaldo = path.join(DIR_ORIGINALES, archivo.ruta);
    if (!(await existe(rutaRespaldo))) {
      fallidas++;
      console.error(`✗ ${archivo.ruta}: no se encontró el respaldo`);
      continue;
    }
    try {
      const contenido = await fs.readFile(rutaRespaldo);
      const tipo = await tipoMimeReal(contenido); // image/png para los originales
      const { error } = await supabase.storage.from(BUCKET).upload(archivo.ruta, contenido, {
        contentType: tipo,
        upsert: true,
        cacheControl: "3600",
      });
      if (error) throw error;
      restauradas++;
      console.log(`[${indice + 1}/${modificadas.length}] ↩ ${archivo.ruta} (${tipo})`);
    } catch (error) {
      fallidas++;
      console.error(`✗ ${archivo.ruta}: ${error.message ?? error}`);
    }
  }

  console.log(`\nRestauradas: ${restauradas} | Fallidas: ${fallidas}`);
}

// ---------- Entrada ----------
const comandos = { respaldar, comprimir, subir, restaurar };

if (!comandos[comando]) {
  console.log("Uso: node scripts/comprimir-imagenes-decorarte.mjs <respaldar|comprimir|subir|restaurar> [--limite=N]");
  process.exit(1);
}

comandos[comando]().catch((error) => {
  console.error("Error:", error.message ?? error);
  process.exit(1);
});
