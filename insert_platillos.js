const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const restaurante = await prisma.restaurante.findFirst();
  if (!restaurante) {
    return console.log("No se encontró ningún restaurante.");
  }

  let categoria = await prisma.categoria.findFirst({ 
    where: { nombre: 'Nuevos', restaurante_id: restaurante.id } 
  });
  
  if (!categoria) {
    categoria = await prisma.categoria.create({
      data: {
        nombre: 'Nuevos',
        restaurante_id: restaurante.id
      }
    });
  }

  const platillos = [
    { nombre: 'Papas gajo', precio: 45.00 },
    { nombre: 'Hamburguesa Crispy', precio: 120.00 },
    { nombre: 'Hamburguesa Pastor', precio: 110.00 },
    { nombre: 'Hamburguesa Paulo', precio: 130.00 },
    { nombre: 'Hamburguesa Hawaiana', precio: 105.00 },
  ];

  for (const platillo of platillos) {
    const existe = await prisma.producto.findFirst({
      where: { nombre: platillo.nombre, restaurante_id: restaurante.id }
    });
    
    if (!existe) {
      await prisma.producto.create({
        data: {
          restaurante_id: restaurante.id,
          categoria_id: categoria.id,
          nombre: platillo.nombre,
          precio: platillo.precio,
          activo: true
        }
      });
      console.log(`✅ Creado: ${platillo.nombre}`);
    } else {
      console.log(`⚠️ Ya existe: ${platillo.nombre}`);
    }
  }

  console.log("¡Base de datos actualizada!");
}

run()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
