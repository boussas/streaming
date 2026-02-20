const prisma = require('../config/database');

class CategoryController {
    async getAll(req, res, next) {
        try {
            const categories = await prisma.category.findMany({
                include: {
                    _count: { select: { courses: true } }
                },
                orderBy: { name: 'asc' }
            });

            res.json({ categories });
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const category = await prisma.category.findUnique({
                where: { id: req.params.id },
                include: {
                    courses: {
                        where: { status: 'PUBLISHED' },
                        take: 10,
                        include: {
                            teacher: { select: { firstName: true, lastName: true } },
                            _count: { select: { videos: true, enrollments: true } }
                        }
                    }
                }
            });

            if (!category) {
                return res.status(404).json({ error: 'Category not found' });
            }

            res.json({ category });
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const { name } = req.body;
            const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

            const category = await prisma.category.create({
                data: { name, slug }
            });

            res.status(201).json({ category });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { name } = req.body;

            const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

            const category = await prisma.category.update({
                where: { id },
                data: { name, slug }
            });

            res.json({ category });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const { id } = req.params;

            await prisma.category.delete({ where: { id } });

            res.json({ message: 'Category deleted successfully' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new CategoryController();
