import { useState, useEffect, useRef } from 'react';
import { coursesAPI, categoriesAPI, statsAPI } from '../services/api';
import CourseCard from '../components/CourseCard';
import { FiChevronLeft, FiChevronRight, FiSearch } from 'react-icons/fi';
import './Courses.css';

function CategorySlider({ title, courses }) {
    const sliderRef = useRef(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const checkScroll = () => {
        const el = sliderRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 0);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    };

    useEffect(() => {
        checkScroll();
        const el = sliderRef.current;
        if (el) el.addEventListener('scroll', checkScroll);
        window.addEventListener('resize', checkScroll);
        return () => {
            if (el) el.removeEventListener('scroll', checkScroll);
            window.removeEventListener('resize', checkScroll);
        };
    }, [courses]);

    const scroll = (direction) => {
        const el = sliderRef.current;
        if (!el) return;
        const scrollAmount = el.clientWidth * 0.8;
        el.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    };

    if (courses.length === 0) return null;

    return (
        <div className="category-section">
            <h2 className="category-title">{title}</h2>
            <div className="slider-wrapper">
                {canScrollLeft && (
                    <button className="slider-arrow slider-arrow-left" onClick={() => scroll('left')}>
                        <FiChevronLeft />
                    </button>
                )}
                <div className="slider-track" ref={sliderRef}>
                    {courses.map(course => (
                        <div className="slider-item" key={course.id}>
                            <CourseCard course={course} />
                        </div>
                    ))}
                </div>
                {canScrollRight && (
                    <button className="slider-arrow slider-arrow-right" onClick={() => scroll('right')}>
                        <FiChevronRight />
                    </button>
                )}
            </div>
        </div>
    );
}

export default function Courses() {
    const [courses, setCourses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [coursesRes, categoriesRes] = await Promise.all([
                coursesAPI.getAll({ limit: 100 }),
                categoriesAPI.getAll()
            ]);

            let fetchedCourses = coursesRes.data.courses;

            if (fetchedCourses.length > 0) {
                try {
                    const statsRes = await statsAPI.getBatchStats(fetchedCourses.map(c => c.id));
                    const statsMap = statsRes.data.stats;
                    fetchedCourses = fetchedCourses.map(c => {
                        const s = statsMap.find(sm => sm.courseId === c.id);
                        return {
                            ...c,
                            averageRating: s?.averageRating || 0,
                            enrollmentCount: s?.enrollmentCount || 0,
                            totalRatings: s?.totalRatings || 0
                        };
                    });
                } catch (err) { }
            }

            setCourses(fetchedCourses);
            setCategories(categoriesRes.data.categories);
        } catch (error) {
            console.error('Error loading data:', error);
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

    // Filter courses by search
    const filteredCourses = search
        ? courses.filter(c => c.title.toLowerCase().includes(search.toLowerCase()))
        : courses;

    // Group courses by category
    const coursesByCategory = {};
    const uncategorized = [];

    filteredCourses.forEach(course => {
        if (course.category) {
            if (!coursesByCategory[course.category.id]) {
                coursesByCategory[course.category.id] = {
                    name: course.category.name,
                    courses: []
                };
            }
            coursesByCategory[course.category.id].courses.push(course);
        } else {
            uncategorized.push(course);
        }
    });

    return (
        <div className="courses-page container">
            <h1 className="page-title">Tous les Cours</h1>

            <div className="courses-search">
                <FiSearch className="courses-search-icon" />
                <input
                    type="text"
                    className="courses-search-input"
                    placeholder="Rechercher un cours..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            {categories.map(cat => {
                const group = coursesByCategory[cat.id];
                if (!group || group.courses.length === 0) return null;
                return (
                    <CategorySlider
                        key={cat.id}
                        title={group.name}
                        courses={group.courses}
                    />
                );
            })}

            {uncategorized.length > 0 && (
                <CategorySlider title="Autres" courses={uncategorized} />
            )}

            {filteredCourses.length === 0 && (
                <div className="empty-state">
                    <p>{search ? 'Aucun cours trouvé.' : 'Aucun cours disponible pour le moment.'}</p>
                </div>
            )}
        </div>
    );
}
