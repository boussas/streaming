const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding social database...');

  // Create sample ratings and comments
  // Note: These reference user, course, and video IDs from other services
  // For demo purposes, we're using placeholder IDs that should be replaced
  // with actual IDs from your IAM and Catalog services
  
  try {
    // Create a sample playlist
    const playlist = await prisma.playlist.create({
      data: {
        name: 'Learning Path: Web Development',
        description: 'A curated collection of web development courses',
        userId: 'd8f7e4c3-b2a1-4f5d-9e8c-1a2b3c4d5e6f', // Should be replaced with actual teacher user ID
      },
    });
    console.log('Created playlist:', playlist.id);

    // Create sample ratings
    const rating = await prisma.rating.create({
      data: {
        score: 5,
        review: 'Excellent course! Very well structured and easy to follow.',
        userId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', // Should be replaced with actual student user ID
        courseId: 'course-uuid-001', // Should be replaced with actual course ID from Catalog service
      },
    });
    console.log('Created rating:', rating.id);

    // Create sample comments
    const comment = await prisma.comment.create({
      data: {
        content: 'Very helpful video! The explanation was clear and the examples were practical.',
        userId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', // Should be replaced with actual student user ID
        videoId: 'video-uuid-001', // Should be replaced with actual video ID from Catalog service
      },
    });
    console.log('Created comment:', comment.id);

    console.log('Social database seeding completed successfully!');
    console.log('\n⚠️  IMPORTANT: Update the seed with actual user, course, and video IDs from your services.');
  } catch (error) {
    console.error('Error during seeding:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
