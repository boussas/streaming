const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding social database...');

  await prisma.rating.create({
    data: {
      score: 5,
      review: 'Excellent course!',
      userId: '589988e4-d9f4-4140-a9eb-f45fb74a3f8f', // admin user id from earlier
      courseId: 'dummy-course-id-123'
    }
  });

  await prisma.comment.create({
    data: {
      content: 'Very helpful video, thanks!',
      userId: '589988e4-d9f4-4140-a9eb-f45fb74a3f8f',
      videoId: 'dummy-video-id-456'
    }
  });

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
