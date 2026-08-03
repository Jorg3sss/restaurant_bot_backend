const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  const rest = await prisma.restaurante.findMany();
  const prods = await prisma.producto.findMany({ select: { id: true, nombre: true, restaurante_id: true } });
  console.log('Restaurantes:', JSON.stringify(rest, null, 2));
  console.log('Productos:', JSON.stringify(prods, null, 2));
}
run().catch(console.error).finally(()=>prisma.$disconnect());
