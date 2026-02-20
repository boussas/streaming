const statsService = require('../stats.service');
const prisma = require('../../config/database');

// Mock prisma
jest.mock('../../config/database', () => ({
    course: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
    },
}));

describe('StatsService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getCourseStats', () => {
        it('should calculate course stats correctly', async () => {
            const courseId = 'course-1';
            const teacherId = 'teacher-1';

            const mockCourse = {
                id: courseId,
                title: 'Test Course',
                _count: {
                    enrollments: 10,
                    videos: 5,
                    comments: 3,
                    ratings: 2
                },
                ratings: [
                    { score: 4 },
                    { score: 5 }
                ],
                videos: [
                    {
                        watchHistory: [
                            { progress: 100, completed: true },
                            { progress: 50, completed: false }
                        ]
                    },
                    {
                        watchHistory: []
                    }
                ]
            };

            prisma.course.findFirst.mockResolvedValue(mockCourse);

            const result = await statsService.getCourseStats(courseId, teacherId);

            expect(prisma.course.findFirst).toHaveBeenCalledWith({
                where: { id: courseId, teacherId },
                include: expect.any(Object)
            });

            expect(result).toMatchObject({
                courseId: courseId,
                title: 'Test Course',
                enrollments: 10,
                totalVideos: 5,
                totalComments: 3,
                totalRatings: 2,
                totalWatchTimeMinutes: 3,
                completionRate: 5
            });
        });

        it('should throw 404 if course not found', async () => {
            prisma.course.findFirst.mockResolvedValue(null);
            await expect(statsService.getCourseStats('invalid', 'teacher')).rejects.toMatchObject({ status: 404 });
        });
    });

    describe('getTeacherStats', () => {
        it('should aggregate teacher stats correctly', async () => {
            const teacherId = 'teacher-1';
            const mockCourses = [
                {
                    id: 'c1',
                    title: 'Course 1',
                    _count: { enrollments: 10, videos: 5 },
                    ratings: [{ score: 5 }, { score: 5 }]
                },
                {
                    id: 'c2',
                    title: 'Course 2',
                    _count: { enrollments: 5, videos: 3 },
                    ratings: [{ score: 2 }]
                }
            ];

            prisma.course.findMany.mockResolvedValue(mockCourses);

            const result = await statsService.getTeacherStats(teacherId);

            expect(result).toEqual({
                totalCourses: 2,
                totalEnrollments: 15,
                totalVideos: 8,
                averageRating: 4, // (5+5+2)/3 = 4
                courses: [
                    {
                        id: 'c1',
                        title: 'Course 1',
                        enrollments: 10,
                        videos: 5,
                        avgRating: 5
                    },
                    {
                        id: 'c2',
                        title: 'Course 2',
                        enrollments: 5,
                        videos: 3,
                        avgRating: 2
                    }
                ]
            });
        });
    });
});
