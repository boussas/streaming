const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('Clearing old IAM data...');
    // Delete in reverse order of dependencies (if any). Since we just have User here:
    await prisma.user.deleteMany({});

    console.log('Seeding new IAM data...');

    const hashedPassword = await bcrypt.hash('password123', 12);

    const users = [
        { email: 'admin@edustream.com', password: hashedPassword, firstName: 'Admin', lastName: 'User', role: 'ADMIN' },

        { email: 'teacher1@edustream.com', password: hashedPassword, firstName: 'Sophie', lastName: 'Martin', role: 'TEACHER' },
        { email: 'teacher2@edustream.com', password: hashedPassword, firstName: 'Thomas', lastName: 'Dubois', role: 'TEACHER' },
        { email: 'teacher3@edustream.com', password: hashedPassword, firstName: 'Marie', lastName: 'Leroux', role: 'TEACHER' },

        { email: 'student1@edustream.com', password: hashedPassword, firstName: 'Lucas', lastName: 'Petit', role: 'STUDENT' },
        { email: 'student2@edustream.com', password: hashedPassword, firstName: 'Emma', lastName: 'Roux', role: 'STUDENT' },
        { email: 'student3@edustream.com', password: hashedPassword, firstName: 'Hugo', lastName: 'Blanc', role: 'STUDENT' }
    ];

    for (const user of users) {
        await prisma.user.create({ data: user });
    }

    console.log('Seeding finished.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
