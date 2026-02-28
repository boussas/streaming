const prisma = require('../config/database');

class ClassController {
    // Get all classes
    async getAll(req, res, next) {
        try {
            const classes = await prisma.class.findMany({
                include: {
                    _count: {
                        select: { students: true }
                    }
                },
                orderBy: { name: 'asc' }
            });
            res.json({ classes });
        } catch (error) {
            next(error);
        }
    }

    // Get class by ID
    async getById(req, res, next) {
        try {
            const classObj = await prisma.class.findUnique({
                where: { id: req.params.id },
                include: {
                    students: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            email: true,
                            avatar: true
                        }
                    }
                }
            });

            if (!classObj) {
                return res.status(404).json({ error: 'Class not found' });
            }

            res.json({ class: classObj });
        } catch (error) {
            next(error);
        }
    }

    // Create new class
    async create(req, res, next) {
        try {
            const { name, description } = req.body;

            const existingClass = await prisma.class.findUnique({
                where: { name }
            });

            if (existingClass) {
                return res.status(400).json({ error: 'Class with this name already exists' });
            }

            const newClass = await prisma.class.create({
                data: {
                    name,
                    description
                }
            });

            res.status(201).json({ class: newClass, message: 'Class created successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Update class
    async update(req, res, next) {
        try {
            const { name, description } = req.body;

            if (name) {
                const existingClass = await prisma.class.findFirst({
                    where: {
                        name,
                        NOT: { id: req.params.id }
                    }
                });

                if (existingClass) {
                    return res.status(400).json({ error: 'Another class with this name already exists' });
                }
            }

            const updatedClass = await prisma.class.update({
                where: { id: req.params.id },
                data: { name, description }
            });

            res.json({ class: updatedClass, message: 'Class updated successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Delete class
    async delete(req, res, next) {
        try {
            await prisma.class.delete({
                where: { id: req.params.id }
            });

            res.json({ message: 'Class deleted successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Add student to class
    async addStudent(req, res, next) {
        try {
            const { classId } = req.params;
            const { studentId } = req.body;

            const updatedClass = await prisma.class.update({
                where: { id: classId },
                data: {
                    students: {
                        connect: { id: studentId }
                    }
                }
            });

            res.json({ class: updatedClass, message: 'Student added to class successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Remove student from class
    async removeStudent(req, res, next) {
        try {
            const { classId, studentId } = req.params;

            await prisma.class.update({
                where: { id: classId },
                data: {
                    students: {
                        disconnect: { id: studentId }
                    }
                }
            });

            res.json({ message: 'Student removed from class successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Get unassigned students (students without a class)
    async getUnassignedStudents(req, res, next) {
        try {
            const students = await prisma.user.findMany({
                where: {
                    role: 'STUDENT',
                    classId: null
                },
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    avatar: true
                },
                orderBy: { firstName: 'asc' }
            });

            res.json({ students });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ClassController();
