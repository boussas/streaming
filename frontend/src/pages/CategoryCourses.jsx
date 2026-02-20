import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { coursesAPI } from '../services/api';
import CourseCard from '../components/CourseCard';
import { FiArrowLeft } from 'react-icons/fi';
import './CategoryCourses.css';

export default function CategoryCourses() {
    const { slug } = useParams();
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categoryName, setCategoryName] = useState('');

    useEffect(() => {
        loadCourses();
    }, [slug]);

    const loadCourses = async () => {
        setLoading(true);
        try {
            const res = await coursesAPI.getAll({ category: slug, limit: 100 });
            setCourses(res.data.courses);
            // Extract category name from the first course
            if (res.data.courses.length > 0 && res.data.courses[0].category) {
                setCategoryName(res.data.courses[0].category.name);
            } else {
                // Capitalize slug as fallback
                setCategoryName(slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' '));
            }
        } catch (error) {
            console.error('Error loading courses:', error);
        } finally {
            setLoading(false);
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
        <div className="category-courses-page container">
            <Link to="/categories" className="back-link">
                <FiArrowLeft /> Retour aux catégories
            </Link>

            <h1 className="page-title">{categoryName}</h1>
            <p className="page-subtitle">{courses.length} cours disponible{courses.length !== 1 ? 's' : ''}</p>

            {courses.length === 0 ? (
                <div className="empty-state">
                    <p>Aucun cours dans cette catégorie pour le moment.</p>
                </div>
            ) : (
                <div className="category-courses-grid">
                    {courses.map(course => (
                        <CourseCard key={course.id} course={course} />
                    ))}
                </div>
            )}
        </div>
    );
}
