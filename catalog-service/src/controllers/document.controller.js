const prisma = require('../config/database');
const path = require('path');
const fs = require('fs');

class DocumentController {
    // Get all documents for a course
    async getByCourse(req, res, next) {
        try {
            const { courseId } = req.params;

            const documents = await prisma.document.findMany({
                where: { courseId },
                orderBy: { order: 'asc' }
            });

            res.json({ documents });
        } catch (error) {
            next(error);
        }
    }

    // Upload document to course
    async upload(req, res, next) {
        try {
            const { courseId } = req.params;
            const { title } = req.body;

            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            // Verify course ownership
            const course = await prisma.course.findFirst({
                where: { id: courseId, teacherId: req.user.id }
            });

            if (!course && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            // Get document count for ordering
            const docCount = await prisma.document.count({ where: { courseId } });

            const document = await prisma.document.create({
                data: {
                    title: title || req.file.originalname,
                    filename: req.file.filename,
                    filePath: `/uploads/documents/${req.file.filename}`,
                    fileSize: req.file.size,
                    mimeType: req.file.mimetype,
                    courseId,
                    order: docCount + 1
                }
            });

            res.status(201).json({ document });
        } catch (error) {
            next(error);
        }
    }

    // Update document
    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { title, order } = req.body;

            const document = await prisma.document.findUnique({
                where: { id },
                include: { course: { select: { teacherId: true } } }
            });

            if (!document) {
                return res.status(404).json({ error: 'Document not found' });
            }

            if (document.course.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            const updated = await prisma.document.update({
                where: { id },
                data: {
                    ...(title && { title }),
                    ...(order !== undefined && { order })
                }
            });

            res.json({ document: updated });
        } catch (error) {
            next(error);
        }
    }

    // Delete document
    async delete(req, res, next) {
        try {
            const { id } = req.params;

            const document = await prisma.document.findUnique({
                where: { id },
                include: { course: { select: { teacherId: true } } }
            });

            if (!document) {
                return res.status(404).json({ error: 'Document not found' });
            }

            if (document.course.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            // Delete file from disk
            const filePath = path.join(process.env.UPLOAD_DIR || './uploads', 'documents', document.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }

            await prisma.document.delete({ where: { id } });

            res.json({ message: 'Document deleted successfully' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new DocumentController();
