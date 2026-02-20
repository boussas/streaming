const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkData() {
    const users = await prisma.user.count();
    const courses = await prisma.course.count();
    console.log(`Users: ${users}`);
    console.log(`Courses: ${courses}`);
}

checkData()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
