const prisma = require('../lib/prisma');

class ProductosService {
  /**
   * Verifica si un producto está disponible en el restaurante por nombre.
   */
  async verificarDisponibilidadProducto(restauranteId, identificador) {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identificador);
    const where = { restaurante_id: restauranteId, activo: true };
    if (isUUID) {
      where.id = identificador;
    } else {
      where.nombre = { equals: identificador, mode: 'insensitive' };
    }

    const productoDb = await prisma.producto.findFirst({ where });

    if (!productoDb) {
      throw new Error(`Producto no disponible o no encontrado: ${identificador}`);
    }

    return productoDb;
  }

  /**
   * Verifica si un modificador (extra) está disponible para un producto específico.
   */
  async verificarDisponibilidadModificador(productoId, identificador) {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identificador);
    const where = { producto_id: productoId, activo: true };
    if (isUUID) {
      where.id = identificador;
    } else {
      where.nombre = { equals: identificador, mode: 'insensitive' };
    }

    const modificadorDb = await prisma.producto_modificador.findFirst({ where });

    if (!modificadorDb) {
      console.warn(`Modificador no encontrado o inactivo: ${identificador}`);
      return null;
    }

    return modificadorDb;
  }

  /**
   * Resuelve los UUIDs y precios a partir de los nombres enviados por la IA.
   * Utiliza las funciones de disponibilidad para calcular subtotales.
   * NOTA: modIA.cantidad = cantidad del extra POR UNIDAD del producto.
   */
  async procesarProductosDelPedido(restauranteId, productosIA) {
    // Validar que no vengan más de 50 productos (protección contra abuso)
    if (productosIA.length > 50) {
      throw new Error('El pedido no puede tener más de 50 productos.');
    }

    const productosValidados = [];
    let subtotalGeneral = 0;

    for (const prodIA of productosIA) {
      // Validar cantidad positiva
      if (!prodIA.cantidad || prodIA.cantidad <= 0) {
        throw new Error(`Cantidad inválida para el producto: ${prodIA.nombre}`);
      }

      // 1. Verificar disponibilidad del producto
      const identifier = prodIA.producto_id || prodIA.nombre;
      if (!identifier) throw new Error("Falta producto_id o nombre en el producto");
      const productoDb = await this.verificarDisponibilidadProducto(restauranteId, identifier);

      let precioUnitario = parseFloat(productoDb.precio);
      let subtotalLinea = precioUnitario * prodIA.cantidad;
      let totalModificadores = 0;
      const modificadoresProcesados = [];

      // 2. Procesar modificadores
      if (prodIA.modificadores && prodIA.modificadores.length > 0) {
        for (const modIA of prodIA.modificadores) {
          // Validar cantidad del modificador
          if (!modIA.cantidad || modIA.cantidad <= 0) {
            continue; // Ignorar extras con cantidad inválida
          }

          const modIdentifier = modIA.producto_modificador_id || modIA.nombre;
          if (!modIdentifier) continue;

          const modificadorDb = await this.verificarDisponibilidadModificador(productoDb.id, modIdentifier);

          if (!modificadorDb) {
            continue; // Ignorar si no existe o no está activo
          }

          const precioAdicional = parseFloat(modificadorDb.precio_adicional);
          // modIA.cantidad es la cantidad del extra POR UNIDAD del producto
          totalModificadores += precioAdicional * modIA.cantidad;

          modificadoresProcesados.push({
            producto_modificador_id: modificadorDb.id,
            nombre_historico: modificadorDb.nombre,
            precio_cobrado: precioAdicional,
            cantidad: modIA.cantidad
          });
        }
      }

      // Subtotal = (precioProducto + sumModificadores) * cantidadProducto
      const subtotalTotalLinea = (precioUnitario + totalModificadores) * prodIA.cantidad;
      subtotalGeneral += subtotalTotalLinea;

      productosValidados.push({
        producto_id: productoDb.id,
        nombre: productoDb.nombre,
        cantidad: prodIA.cantidad,
        precio_unitario: precioUnitario,
        subtotal: subtotalTotalLinea,
        notas: prodIA.notas || null,
        modificadores: modificadoresProcesados
      });
    }

    return {
      productos: productosValidados,
      subtotalGeneral
    };
  }

  /**
   * Devuelve todos los productos activos agrupados por categoría.
   * Útil para inyectar el menú al system prompt de la IA.
   */
  async obtenerMenuCompleto(restauranteId) {
    const categorias = await prisma.categoria.findMany({
      where: {
        restaurante_id: restauranteId,
        activo: true
      },
      include: {
        producto: {
          where: { activo: true },
          include: {
            producto_modificador: {
              where: { activo: true }
            }
          },
          orderBy: { nombre: 'asc' }
        }
      },
      orderBy: { orden: 'asc' }
    });

    return categorias;
  }

  /**
   * Devuelve TODOS los productos (activos e inactivos) agrupados por categoría.
   * Usado por el panel admin para gestionar disponibilidad.
   */
  async obtenerMenuCompletoAdmin(restauranteId) {
    const categorias = await prisma.categoria.findMany({
      where: {
        restaurante_id: restauranteId,
        activo: true
      },
      include: {
        producto: {
          include: {
            producto_modificador: true
          },
          orderBy: { nombre: 'asc' }
        }
      },
      orderBy: { orden: 'asc' }
    });

    return categorias;
  }

  /**
   * Lista de productos con activo = false.
   * Necesario para la variable `productos_no_disponibles` del AI Agent.
   */
  async obtenerProductosNoDisponibles(restauranteId) {
    return await prisma.producto.findMany({
      where: {
        restaurante_id: restauranteId,
        activo: false
      },
      select: {
        id: true,
        nombre: true,
        categoria: { select: { nombre: true } }
      }
    });
  }

  /**
   * Cambia el estado activo/inactivo de un producto. Para el panel admin.
   */
  async toggleDisponibilidad(productoId, activo) {
    const producto = await prisma.producto.findUnique({
      where: { id: productoId }
    });

    if (!producto) {
      throw new Error(`Producto no encontrado: ${productoId}`);
    }

    const nuevoActivo = typeof activo === 'boolean' ? activo : !producto.activo;

    return await prisma.producto.update({
      where: { id: productoId },
      data: { activo: nuevoActivo, updated_at: new Date() }
    });
  }

  /**
   * Obtiene la información detallada de un producto específico (ingredientes, precios, etc.)
   * Puede buscar por ID o por coincidencia parcial del nombre.
   */
  async obtenerInformacionProducto(restauranteId, query) {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(query);

    const where = { restaurante_id: restauranteId };
    
    if (isUUID) {
      where.id = query;
    } else {
      where.nombre = { contains: query, mode: 'insensitive' };
    }

    const producto = await prisma.producto.findFirst({
      where,
      include: {
        categoria: { select: { nombre: true } },
        producto_modificador: { where: { activo: true } }
      }
    });

    return producto;
  }
}

module.exports = new ProductosService();
