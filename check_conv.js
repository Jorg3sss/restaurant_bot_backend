const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  const conv = await prisma.conversacion.findFirst({
    where: { cliente_id: 'bb469c04-5287-4ef5-9e63-a50c8c4ae115' },
    orderBy: { created_at: 'desc' },
    include: { mensaje: true }
  });
  console.log(JSON.stringify(conv, null, 2));
}
run().catch(console.error).finally(() => prisma.$disconnect());
