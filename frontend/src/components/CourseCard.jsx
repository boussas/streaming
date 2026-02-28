import { Link } from 'react-router-dom';
import { FiClock, FiUsers, FiStar } from 'react-icons/fi';
import './CourseCard.css';

export default function CourseCard({ course }) {
    const formatDuration = (seconds) => {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        if (hours > 0) return `${hours}h ${minutes}min`;
        return `${minutes}min`;
    };

    return (
        <Link to={`/courses/${course.id}`} className="course-card">
            <div className="course-thumbnail">
                {course.thumbnail ? (
                    <img src={course.thumbnail.startsWith('http') ? course.thumbnail : `http://${window.location.hostname}:8080${course.thumbnail}`} alt={course.title} />
                ) : (
                    <div className="thumbnail-placeholder">
                        <span>{course.title[0]}</span>
                    </div>
                )}
                {course.level && (
                    <span className="course-level badge badge-primary">{course.level}</span>
                )}
            </div>

            <div className="course-content">
                <h3 className="course-title">{course.title}</h3>

                <p className="course-teacher">
                    {course.teacher?.firstName} {course.teacher?.lastName}
                    {course._count?.enrollments > 100 && ', ...'}
                </p>

                <div className="course-rating-row">
                    <span className="rating-score">{course.averageRating || '0.0'}</span>
                    <div className="stars">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <FiStar
                                key={star}
                                className={star <= Math.round(course.averageRating || 0) ? 'fill-current' : ''}
                            />
                        ))}
                    </div>
                    <span className="rating-count">({course.enrollmentCount || 0})</span>
                </div>
            </div>
        </Link>
    );
}
