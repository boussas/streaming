import { useState, useEffect } from 'react';
import { coursesAPI } from '../services/api';
import CourseCard from '../components/CourseCard';
import { FiX } from 'react-icons/fi';
import './Courses.css'; // Reuse courses styling

export default function MyLearning() {
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadEnrollments();
    }, []);

    const loadEnrollments = async () => {
        try {
            const response = await coursesAPI.getMyEnrollments();
            setEnrollments(response.data.enrollments);
        } catch (error) {
            console.error('Error loading enrollments:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleUnenroll = async (courseId, e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!window.confirm('Voulez-vous vraiment vous désinscrire de ce cours ?')) return;

        try {
            await coursesAPI.unenroll(courseId);
            setEnrollments(prev => prev.filter(enr => enr.course.id !== courseId));
        } catch (error) {
            console.error('Error unenrolling:', error);
        }
    };

    if (loading) {
        return (
            <div className="loader">
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <div className="courses-page">
            <div className="container">
                <div className="courses-header">
                    <h1>Mon Apprentissage</h1>
                    <p>Retrouvez tous les cours auxquels vous êtes inscrit.</p>
                </div>

                {enrollments.length === 0 ? (
                    <div className="empty-state">
                        <p>Vous n'êtes inscrit à aucun cours pour le moment.</p>
                    </div>
                ) : (
                    <div className="courses-grid">
                        {enrollments.map(enrollment => (
                            <div key={enrollment.course.id} className="learning-card-wrapper" style={{ position: 'relative' }}>
                                <CourseCard course={enrollment.course} />
                                <button
                                    className="btn-icon danger"
                                    style={{
                                        position: 'absolute',
                                        top: '10px',
                                        right: '10px',
                                        zIndex: 10,
                                        background: 'rgba(0,0,0,0.6)',
                                        color: '#ff4d4d',
                                        borderRadius: '50%',
                                        width: '32px',
                                        height: '32px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}
                                    onClick={(e) => handleUnenroll(enrollment.course.id, e)}
                                    title="Se désinscrire"
                                >
                                    <FiX />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
