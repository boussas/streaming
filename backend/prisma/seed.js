const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting database seed...');

    // Create categories
    const categories = await Promise.all([
        prisma.category.upsert({
            where: { slug: 'programming' },
            update: {},
            create: { name: 'Programmation', slug: 'programming' }
        }),
        prisma.category.upsert({
            where: { slug: 'web-development' },
            update: {},
            create: { name: 'Développement Web', slug: 'web-development' }
        }),
        prisma.category.upsert({
            where: { slug: 'data-science' },
            update: {},
            create: { name: 'Data Science', slug: 'data-science' }
        }),
        prisma.category.upsert({
            where: { slug: 'design' },
            update: {},
            create: { name: 'Design', slug: 'design' }
        }),
        prisma.category.upsert({
            where: { slug: 'business' },
            update: {},
            create: { name: 'Business', slug: 'business' }
        })
    ]);

    console.log('✅ Categories created');

    // Hash passwords
    const password = await bcrypt.hash('password123', 12);

    // Create admin user
    const admin = await prisma.user.upsert({
        where: { email: 'admin@streaming.local' },
        update: {},
        create: {
            email: 'admin@streaming.local',
            password,
            firstName: 'Admin',
            lastName: 'System',
            role: 'ADMIN',
            bio: 'Administrateur de la plateforme'
        }
    });

    // Create teacher users
    const teacher1 = await prisma.user.upsert({
        where: { email: 'teacher@streaming.local' },
        update: {},
        create: {
            email: 'teacher@streaming.local',
            password,
            firstName: 'Marie',
            lastName: 'Dupont',
            role: 'TEACHER',
            bio: 'Experte en développement web avec 10 ans d\'expérience'
        }
    });

    const teacher2 = await prisma.user.upsert({
        where: { email: 'teacher2@streaming.local' },
        update: {},
        create: {
            email: 'teacher2@streaming.local',
            password,
            firstName: 'Jean',
            lastName: 'Martin',
            role: 'TEACHER',
            bio: 'Data Scientist et formateur Python'
        }
    });

    console.log('✅ Users created');

    // Create student users
    const student = await prisma.user.upsert({
        where: { email: 'student@streaming.local' },
        update: {},
        create: {
            email: 'student@streaming.local',
            password,
            firstName: 'Lucas',
            lastName: 'Bernard',
            role: 'STUDENT'
        }
    });

    // Create courses
    const course1 = await prisma.course.upsert({
        where: { id: 'course-react-fundamentals' },
        update: {},
        create: {
            id: 'course-react-fundamentals',
            title: 'React.js - Les Fondamentaux',
            description: 'Apprenez React.js de zéro. Ce cours couvre les composants, le state, les props, les hooks et bien plus encore.',
            status: 'PUBLISHED',
            teacherId: teacher1.id,
            categoryId: categories[1].id,
            duration: 7200
        }
    });

    const course2 = await prisma.course.upsert({
        where: { id: 'course-nodejs-api' },
        update: {},
        create: {
            id: 'course-nodejs-api',
            title: 'API REST avec Node.js et Express',
            description: 'Créez des APIs professionnelles avec Node.js, Express, et les meilleures pratiques de l\'industrie.',
            status: 'PUBLISHED',
            teacherId: teacher1.id,
            categoryId: categories[1].id,
            duration: 10800
        }
    });

    const course3 = await prisma.course.upsert({
        where: { id: 'course-python-data' },
        update: {},
        create: {
            id: 'course-python-data',
            title: 'Python pour la Data Science',
            description: 'Maîtrisez Python, Pandas, NumPy et les bibliothèques essentielles pour l\'analyse de données.',
            status: 'PUBLISHED',
            teacherId: teacher2.id,
            categoryId: categories[2].id,
            duration: 14400
        }
    });

    console.log('✅ Courses created');

    // Create videos for course 1
    await prisma.video.createMany({
        skipDuplicates: true,
        data: [
            {
                id: 'video-react-1',
                title: 'Introduction à React',
                description: 'Présentation de React et de son écosystème',
                filename: 'react-intro.mp4',
                duration: 600,
                order: 1,
                courseId: course1.id
            },
            {
                id: 'video-react-2',
                title: 'Composants et JSX',
                description: 'Création de composants React avec JSX',
                filename: 'react-components.mp4',
                duration: 900,
                order: 2,
                courseId: course1.id
            },
            {
                id: 'video-react-3',
                title: 'State et Props',
                description: 'Gestion de l\'état et passage de props',
                filename: 'react-state.mp4',
                duration: 1200,
                order: 3,
                courseId: course1.id
            }
        ]
    });

    // Create enrollments
    await prisma.enrollment.upsert({
        where: { userId_courseId: { userId: student.id, courseId: course1.id } },
        update: {},
        create: {
            userId: student.id,
            courseId: course1.id,
            progress: 33
        }
    });

    console.log('✅ Videos and enrollments created');

    // Create some ratings
    await prisma.rating.upsert({
        where: { userId_courseId: { userId: student.id, courseId: course1.id } },
        update: {},
        create: {
            userId: student.id,
            courseId: course1.id,
            score: 5
        }
    });

    console.log('✅ Ratings created');

    console.log('\n🎉 Database seeded successfully!');
    console.log('\n📧 Test accounts:');
    console.log('   Admin:   admin@streaming.local / password123');
    console.log('   Teacher: teacher@streaming.local / password123');
    console.log('   Student: student@streaming.local / password123');
}

main()
    .catch((e) => {
        console.error('❌ Seed error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
