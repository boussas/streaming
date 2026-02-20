const prisma = require('../config/database');

class QuizController {
    // Get all quizzes for a course
    async getByCourse(req, res, next) {
        try {
            const { courseId } = req.params;

            const quizzes = await prisma.quiz.findMany({
                where: { courseId },
                include: {
                    _count: { select: { questions: true, submissions: true } }
                },
                orderBy: { order: 'asc' }
            });

            res.json({ quizzes });
        } catch (error) {
            next(error);
        }
    }

    // Get quiz by ID (with questions, answers hidden for students)
    async getById(req, res, next) {
        try {
            const { id } = req.params;

            const quiz = await prisma.quiz.findUnique({
                where: { id },
                include: {
                    course: { select: { teacherId: true } },
                    questions: {
                        orderBy: { order: 'asc' },
                        include: {
                            answers: {
                                select: {
                                    id: true,
                                    content: true,
                                    // Only show isCorrect to teachers
                                    isCorrect: req.user?.role === 'TEACHER' || req.user?.role === 'ADMIN'
                                }
                            }
                        }
                    }
                }
            });

            if (!quiz) {
                return res.status(404).json({ error: 'Quiz not found' });
            }

            // Check if user already submitted
            let submission = null;
            if (req.user) {
                submission = await prisma.quizSubmission.findUnique({
                    where: {
                        userId_quizId: { userId: req.user.id, quizId: id }
                    }
                });
            }

            res.json({ quiz, submission });
        } catch (error) {
            next(error);
        }
    }

    // Create quiz with questions and answers
    async create(req, res, next) {
        try {
            const { courseId } = req.params;
            const { title, description, questions } = req.body;

            // Verify course ownership
            const course = await prisma.course.findFirst({
                where: { id: courseId, teacherId: req.user.id }
            });

            if (!course && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            // Get quiz count for ordering
            const quizCount = await prisma.quiz.count({ where: { courseId } });

            const quiz = await prisma.quiz.create({
                data: {
                    title,
                    description,
                    courseId,
                    order: quizCount + 1,
                    questions: {
                        create: questions?.map((q, qIndex) => ({
                            content: q.content,
                            order: qIndex + 1,
                            answers: {
                                create: q.answers?.map(a => ({
                                    content: a.content,
                                    isCorrect: a.isCorrect || false
                                }))
                            }
                        })) || []
                    }
                },
                include: {
                    questions: {
                        include: { answers: true }
                    }
                }
            });

            res.status(201).json({ quiz });
        } catch (error) {
            next(error);
        }
    }

    // Update quiz
    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { title, description } = req.body;

            const quiz = await prisma.quiz.findUnique({
                where: { id },
                include: { course: { select: { teacherId: true } } }
            });

            if (!quiz) {
                return res.status(404).json({ error: 'Quiz not found' });
            }

            if (quiz.course.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            const updated = await prisma.quiz.update({
                where: { id },
                data: {
                    ...(title && { title }),
                    ...(description !== undefined && { description })
                }
            });

            res.json({ quiz: updated });
        } catch (error) {
            next(error);
        }
    }

    // Delete quiz
    async delete(req, res, next) {
        try {
            const { id } = req.params;

            const quiz = await prisma.quiz.findUnique({
                where: { id },
                include: { course: { select: { teacherId: true } } }
            });

            if (!quiz) {
                return res.status(404).json({ error: 'Quiz not found' });
            }

            if (quiz.course.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            await prisma.quiz.delete({ where: { id } });

            res.json({ message: 'Quiz deleted successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Add question to quiz
    async addQuestion(req, res, next) {
        try {
            const { id } = req.params;
            const { content, answers } = req.body;

            const quiz = await prisma.quiz.findUnique({
                where: { id },
                include: { course: { select: { teacherId: true } } }
            });

            if (!quiz) {
                return res.status(404).json({ error: 'Quiz not found' });
            }

            if (quiz.course.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            const questionCount = await prisma.question.count({ where: { quizId: id } });

            const question = await prisma.question.create({
                data: {
                    content,
                    quizId: id,
                    order: questionCount + 1,
                    answers: {
                        create: answers?.map(a => ({
                            content: a.content,
                            isCorrect: a.isCorrect || false
                        })) || []
                    }
                },
                include: { answers: true }
            });

            res.status(201).json({ question });
        } catch (error) {
            next(error);
        }
    }

    // Delete question
    async deleteQuestion(req, res, next) {
        try {
            const { questionId } = req.params;

            const question = await prisma.question.findUnique({
                where: { id: questionId },
                include: { quiz: { include: { course: { select: { teacherId: true } } } } }
            });

            if (!question) {
                return res.status(404).json({ error: 'Question not found' });
            }

            if (question.quiz.course.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            await prisma.question.delete({ where: { id: questionId } });

            res.json({ message: 'Question deleted successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Submit quiz answers
    async submit(req, res, next) {
        try {
            const { id } = req.params;
            const { answers } = req.body; // { questionId: answerId }

            // Check if already submitted
            const existing = await prisma.quizSubmission.findUnique({
                where: {
                    userId_quizId: { userId: req.user.id, quizId: id }
                }
            });

            if (existing) {
                return res.status(400).json({ error: 'You have already submitted this quiz' });
            }

            // Get quiz with correct answers
            const quiz = await prisma.quiz.findUnique({
                where: { id },
                include: {
                    questions: {
                        include: {
                            answers: { where: { isCorrect: true } }
                        }
                    }
                }
            });

            if (!quiz) {
                return res.status(404).json({ error: 'Quiz not found' });
            }

            // Calculate score
            let correctCount = 0;
            const totalQuestions = quiz.questions.length;

            quiz.questions.forEach(question => {
                const userAnswer = answers[question.id];
                const correctAnswer = question.answers[0]; // First correct answer
                if (correctAnswer && userAnswer === correctAnswer.id) {
                    correctCount++;
                }
            });

            const score = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;

            // Save submission
            const submission = await prisma.quizSubmission.create({
                data: {
                    userId: req.user.id,
                    quizId: id,
                    score,
                    answers
                }
            });

            // Get correct answers to return to user for feedback
            const correctAnswers = {};
            quiz.questions.forEach(q => {
                const correct = q.answers.find(a => a.isCorrect);
                if (correct) {
                    correctAnswers[q.id] = correct.id;
                }
            });

            res.json({
                submission,
                result: {
                    correct: correctCount,
                    total: totalQuestions,
                    score: Math.round(score),
                    details: correctAnswers
                }
            });
        } catch (error) {
            next(error);
        }
    }

    // Reset quiz submission (allow retry)
    async reset(req, res, next) {
        try {
            const { id } = req.params;

            await prisma.quizSubmission.deleteMany({
                where: {
                    userId: req.user.id,
                    quizId: id
                }
            });

            res.json({ message: 'Quiz reset successfully' });
        } catch (error) {
            next(error);
        }
    }

    // Get user's quiz results
    async getMyResults(req, res, next) {
        try {
            const submissions = await prisma.quizSubmission.findMany({
                where: { userId: req.user.id },
                include: {
                    quiz: {
                        select: {
                            id: true,
                            title: true,
                            course: { select: { id: true, title: true } }
                        }
                    }
                },
                orderBy: { submittedAt: 'desc' }
            });

            res.json({ submissions });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new QuizController();
