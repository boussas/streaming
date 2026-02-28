const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    try {
        const playlists = await prisma.playlist.findMany({
            include: {
                _count: { select: { videos: true } },
                videos: {
                    orderBy: { order: 'asc' }
                }
            }
        });
        console.log(JSON.stringify(playlists, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
