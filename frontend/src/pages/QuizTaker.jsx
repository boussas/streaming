import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { quizzesAPI } from '../services/api';
import { FiArrowLeft, FiCheck, FiX, FiAward } from 'react-icons/fi';
import './QuizTaker.css';

export default function QuizTaker() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [quiz, setQuiz] = useState(null);
    const [submission, setSubmission] = useState(null);
    const [answers, setAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState(null);

    useEffect(() => {
        loadQuiz();
    }, [id]);

    const loadQuiz = async () => {
        try {
            const res = await quizzesAPI.getById(id);
            setQuiz(res.data.quiz);
            setSubmission(res.data.submission);
        } catch (error) {
            console.error('Error loading quiz:', error);
            navigate('/');
        } finally {
            setLoading(false);
        }
    };

    const selectAnswer = (questionId, answerId) => {
        if (submission) return; // Already submitted
        setAnswers(prev => ({
            ...prev,
            [questionId]: answerId
        }));
    };

    const handleSubmit = async () => {
        if (Object.keys(answers).length !== quiz.questions.length) {
            alert('Veuillez répondre à toutes les questions');
            return;
        }

        setSubmitting(true);
        try {
            const res = await quizzesAPI.submit(id, answers);
            setResult(res.data.result);
            setSubmission(res.data.submission);
        } catch (error) {
            console.error('Error submitting quiz:', error);
            if (error.response?.data?.error) {
                alert(error.response.data.error);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleReset = async () => {
        if (!window.confirm('Voulez-vous vraiment recommencer ce quiz ?')) return;

        setSubmitting(true);
        try {
            await quizzesAPI.reset(id);
            setResult(null);
            setSubmission(null);
            setAnswers({});
            loadQuiz();
        } catch (error) {
            console.error('Error resetting quiz:', error);
            alert('Erreur lors de la réinitialisation');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return <div className="loader"><div className="spinner"></div></div>;
    }

    if (!quiz) return null;

    return (
        <div className="quiz-taker container">
            <Link to={`/courses/${quiz.courseId}`} className="back-link">
                <FiArrowLeft /> Retour au cours
            </Link>

            {/* Result Header if submitted */}
            {(submission || result) && (
                <div className="result-card">
                    <div className="result-header-content">
                        <div className="score-display">
                            <span className="score-label">Votre score :</span>
                            <span className={`score-value ${(result?.score || submission?.score) >= 50 ? 'text-success' : 'text-danger'}`}>
                                {Math.round(result?.score || submission?.score)}%
                            </span>
                        </div>
                        <button
                            className="btn btn-secondary retry-btn"
                            onClick={handleReset}
                            disabled={submitting}
                        >
                            <span className="icon">↺</span> Réessayer
                        </button>
                    </div>
                </div>
            )}

            <div className="quiz-header">
                <h1>{quiz.title}</h1>
                {quiz.description && <p>{quiz.description}</p>}
                <span className="question-count">
                    {quiz.questions.length} questions
                </span>
            </div>

            <div className="questions-list">
                {quiz.questions.map((question, qIndex) => {
                    // Check if question was answered correctly in the result details
                    const isCorrect = result?.details ? result.details[question.id] === answers[question.id] : undefined;
                    const correctAnswerId = result?.details ? result.details[question.id] : undefined;

                    return (
                        <div key={question.id} className="question-card">
                            <div className="question-header">
                                <span className="question-number">Question {qIndex + 1}</span>
                                {result && (
                                    <span className={`question-status ${isCorrect ? 'correct' : 'incorrect'}`}>
                                        {isCorrect ? <FiCheck /> : <FiX />}
                                    </span>
                                )}
                            </div>
                            <p className="question-content">{question.content}</p>

                            <div className="answers-list">
                                {question.answers.map(answer => {
                                    const isSelected = answers[question.id] === answer.id;
                                    const isRealCorrect = result && answer.id === correctAnswerId;

                                    let answerClass = 'answer-option';
                                    if (isSelected) answerClass += ' selected';
                                    if (result) {
                                        if (isRealCorrect) answerClass += ' correct';
                                        if (isSelected && !isRealCorrect) answerClass += ' incorrect';
                                    }

                                    return (
                                        <button
                                            key={answer.id}
                                            className={answerClass}
                                            onClick={() => !result && selectAnswer(question.id, answer.id)}
                                            disabled={!!result}
                                        >
                                            <span className="answer-indicator">
                                                {isRealCorrect ? <FiCheck /> : (isSelected ? <FiX /> : null)}
                                            </span>
                                            <span className="answer-text">{answer.content}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>

            {!result && !submission && (
                <div className="quiz-footer">
                    <p className="answers-count">
                        {Object.keys(answers).length} / {quiz.questions.length} réponses
                    </p>
                    <button
                        className="btn btn-primary btn-lg"
                        onClick={handleSubmit}
                        disabled={submitting || Object.keys(answers).length !== quiz.questions.length}
                    >
                        {submitting ? 'Envoi en cours...' : 'Soumettre le quiz'}
                    </button>
                </div>
            )}
        </div>
    );
}
