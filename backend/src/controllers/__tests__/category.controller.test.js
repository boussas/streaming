const categoryController = require('../category.controller');
const prisma = require('../../config/database');

// Mock prisma
jest.mock('../../config/database', () => ({
    category: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
    },
}));

describe('CategoryController', () => {
    let req, res, next;

    beforeEach(() => {
        jest.clearAllMocks();
        req = {
            params: {},
            body: {}
        };
        res = {
            json: jest.fn(),
            status: jest.fn().mockReturnThis()
        };
        next = jest.fn();
    });

    describe('getAll', () => {
        it('should return all categories', async () => {
            const categories = [{ id: 1, name: 'Web Dev' }];
            prisma.category.findMany.mockResolvedValue(categories);

            await categoryController.getAll(req, res, next);

            expect(prisma.category.findMany).toHaveBeenCalledWith({
                include: { _count: { select: { courses: true } } },
                orderBy: { name: 'asc' }
            });
            expect(res.json).toHaveBeenCalledWith({ categories });
        });

        it('should handle errors', async () => {
            const error = new Error('Database Error');
            prisma.category.findMany.mockRejectedValue(error);

            await categoryController.getAll(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
        });
    });

    describe('create', () => {
        it('should create a new category', async () => {
            req.body = { name: 'Data Science' };
            const createdCategory = { id: 1, name: 'Data Science', slug: 'data-science' };

            prisma.category.create.mockResolvedValue(createdCategory);

            await categoryController.create(req, res, next);

            expect(prisma.category.create).toHaveBeenCalledWith({
                data: { name: 'Data Science', slug: 'data-science' }
            });
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({ category: createdCategory });
        });
    });

    describe('update', () => {
        it('should update an existing category', async () => {
            req.params.id = 'cat-1';
            req.body = { name: 'Updated Name' };
            const updatedCategory = { id: 'cat-1', name: 'Updated Name', slug: 'updated-name' };

            prisma.category.update.mockResolvedValue(updatedCategory);

            await categoryController.update(req, res, next);

            expect(prisma.category.update).toHaveBeenCalledWith({
                where: { id: 'cat-1' },
                data: { name: 'Updated Name', slug: 'updated-name' }
            });
            expect(res.json).toHaveBeenCalledWith({ category: updatedCategory });
        });
    });

    describe('delete', () => {
        it('should delete a category', async () => {
            req.params.id = 'cat-1';

            prisma.category.delete.mockResolvedValue({ id: 'cat-1' });

            await categoryController.delete(req, res, next);

            expect(prisma.category.delete).toHaveBeenCalledWith({ where: { id: 'cat-1' } });
            expect(res.json).toHaveBeenCalledWith({ message: 'Category deleted successfully' });
        });
    });
});
