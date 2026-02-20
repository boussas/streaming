const prisma = require('../config/database');

class ClassController {
    // Get all classes
    async getAll(req, res, next) {
        try {
            const classes = await prisma.class.findMany({
                include: {
                    _count: { select: { students: true } }
                },
                orderBy: { name: 'asc' }
            });

            res.json({ classes });
        } catch (error) {
            next(error);
        }
    }

    // Get class by ID with students
    async getById(req, res, next) {
        try {
            const classData = await prisma.class.findUnique({
                where: { id: req.params.id },
                include: {
                    students: {
                        select: {
                            id: true,
                            email: true,
                            firstName: true,
                            lastName: true,
                            createdAt: true
                        },
                        orderBy: { lastName: 'asc' }
                    },
                    _count: { select: { students: true } }
                }
            });

            if (!classData) {
                return res.status(404).json({ error: 'Classe non trouvée' });
            }

            res.json({ class: classData });
        } catch (error) {
            next(error);
        }
    }

    // Create class
    async create(req, res, next) {
        try {
            const { name, description } = req.body;

            const existingClass = await prisma.class.findUnique({ where: { name } });
            if (existingClass) {
                return res.status(400).json({ error: 'Une classe avec ce nom existe déjà' });
            }

            const newClass = await prisma.class.create({
                data: { name, description }
            });

            res.status(201).json({
                message: 'Classe créée avec succès',
                class: newClass
            });
        } catch (error) {
            next(error);
        }
    }

    // Update class
    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { name, description } = req.body;

            // Check if name is already taken by another class
            if (name) {
                const existing = await prisma.class.findFirst({
                    where: { name, NOT: { id } }
                });
                if (existing) {
                    return res.status(400).json({ error: 'Ce nom de classe est déjà utilisé' });
                }
            }

            const updatedClass = await prisma.class.update({
                where: { id },
                data: { name, description }
            });

            res.json({
                message: 'Classe mise à jour avec succès',
                class: updatedClass
            });
        } catch (error) {
            next(error);
        }
    }

    // Delete class
    async delete(req, res, next) {
        try {
            const { id } = req.params;

            // Check if class has students
            const classData = await prisma.class.findUnique({
                where: { id },
                include: { _count: { select: { students: true } } }
            });

            if (!classData) {
                return res.status(404).json({ error: 'Classe non trouvée' });
            }

            if (classData._count.students > 0) {
                return res.status(400).json({
                    error: 'Impossible de supprimer une classe contenant des étudiants'
                });
            }

            await prisma.class.delete({ where: { id } });

            res.json({ message: 'Classe supprimée avec succès' });
        } catch (error) {
            next(error);
        }
    }

    // Add student to class
    async addStudent(req, res, next) {
        try {
            const { id } = req.params;
            const { studentId } = req.body;

            // Verify student exists and is a STUDENT
            const student = await prisma.user.findUnique({ where: { id: studentId } });
            if (!student) {
                return res.status(404).json({ error: 'Étudiant non trouvé' });
            }
            if (student.role !== 'STUDENT') {
                return res.status(400).json({ error: 'Seuls les étudiants peuvent être ajoutés à une classe' });
            }

            const updatedStudent = await prisma.user.update({
                where: { id: studentId },
                data: { classId: id },
                select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                    classId: true
                }
            });

            res.json({
                message: 'Étudiant ajouté à la classe',
                student: updatedStudent
            });
        } catch (error) {
            next(error);
        }
    }

    // Remove student from class
    async removeStudent(req, res, next) {
        try {
            const { id, studentId } = req.params;

            const updatedStudent = await prisma.user.update({
                where: { id: studentId },
                data: { classId: null }
            });

            res.json({ message: 'Étudiant retiré de la classe' });
        } catch (error) {
            next(error);
        }
    }

    // Get students without a class
    async getUnassignedStudents(req, res, next) {
        try {
            const students = await prisma.user.findMany({
                where: {
                    role: 'STUDENT',
                    classId: null
                },
                select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                    createdAt: true
                },
                orderBy: { lastName: 'asc' }
            });

            res.json({ students });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ClassController();
