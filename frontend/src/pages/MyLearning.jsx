import { useState, useEffect } from 'react';
import { coursesAPI, statsAPI } from '../services/api';
import CourseCard from '../components/CourseCard';
import { FiX } from 'react-icons/fi';
import './Courses.css';
import './MyLearning.css';

export default function MyLearning() {
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadEnrollments();
    }, []);

    const loadEnrollments = async () => {
        try {
            const response = await coursesAPI.getMyEnrollments();
            const rawEnrollments = response.data.enrollments;

            // Since learning-service only returns courseId, we need to fetch details for each
            const populated = await Promise.all(
                rawEnrollments.map(async (enr) => {
                    try {
                        const courseRes = await coursesAPI.getById(enr.courseId);
                        return { ...enr, course: courseRes.data.course };
                    } catch (e) {
                        return { ...enr, course: { id: enr.courseId, title: 'Course not found', deleted: true } };
                    }
                })
            );

            // Fetch and merge stats
            if (populated.length > 0) {
                try {
                    const courseIds = populated.map(p => p.courseId);
                    const statsRes = await statsAPI.getBatchStats(courseIds);
                    const statsMap = statsRes.data.stats;

                    const enriched = populated.map(p => {
                        const s = statsMap.find(sm => sm.courseId === p.courseId);
                        return {
                            ...p,
                            course: {
                                ...p.course,
                                averageRating: s?.averageRating || 0,
                                enrollmentCount: s?.enrollmentCount || 0,
                                totalRatings: s?.totalRatings || 0
                            }
                        };
                    });
                    setEnrollments(enriched);
                } catch (err) {
                    setEnrollments(populated);
                }
            } else {
                setEnrollments(populated);
            }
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
            setEnrollments(prev => prev.filter(enr => enr.courseId !== courseId));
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
                            <div key={enrollment.course.id} className="learning-card-container">
                                <CourseCard course={enrollment.course} />
                                <div className="learning-card-footer">
                                    <button
                                        className="unenroll-btn"
                                        onClick={(e) => handleUnenroll(enrollment.course.id, e)}
                                    >
                                        <FiX /> Se désinscrire
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
