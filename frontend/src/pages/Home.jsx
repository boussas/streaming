import { useState, useEffect, useRef } from 'react';
import { coursesAPI, categoriesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import CourseCard from '../components/CourseCard';
import { FiSearch, FiFilter, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import './Home.css';

export default function Home() {
    const { user } = useAuth();
    const [courses, setCourses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [recommendations, setRecommendations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        if (user) {
            loadRecommendations();
        }
    }, [user]);

    useEffect(() => {
        loadCourses();
    }, [search, selectedCategory]);

    const loadData = async () => {
        try {
            const [coursesRes, categoriesRes] = await Promise.all([
                coursesAPI.getAll(),
                categoriesAPI.getAll()
            ]);
            setCourses(coursesRes.data.courses);
            setCategories(categoriesRes.data.categories);
        } catch (error) {
            console.error('Error loading data:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadRecommendations = async () => {
        try {
            const response = await coursesAPI.getRecommendations();
            setRecommendations(response.data.courses);
        } catch (error) {
            console.error('Error loading recommendations:', error);
        }
    };

    const loadCourses = async () => {
        try {
            const params = {};
            if (search) params.search = search;
            if (selectedCategory) params.category = selectedCategory;

            const response = await coursesAPI.getAll(params);
            setCourses(response.data.courses);
        } catch (error) {
            console.error('Error loading courses:', error);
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
        <div className="home-page">
            {/* Hero Section */}
            <section className="hero">
                <div className="hero-content">
                    <p className="hero-subtitle">
                        Découvrez des milliers de cours dispensés par des experts.
                    </p>
                    <div className="hero-search">
                        <FiSearch className="search-icon" />
                        <input
                            type="text"
                            placeholder="Rechercher un cours..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="search-input"
                        />
                    </div>
                </div>
            </section>

            {/* Categories */}
            <section className="container">
                <div className="categories-slider-wrapper">
                    {categories.length > 4 && (
                        <button
                            className="cat-arrow cat-arrow-left"
                            onClick={() => {
                                const el = document.querySelector('.categories-bar');
                                if (el) el.scrollBy({ left: -200, behavior: 'smooth' });
                            }}
                        >
                            <FiChevronLeft />
                        </button>
                    )}
                    <div className="categories-bar">
                        <button
                            className={`category-btn ${!selectedCategory ? 'active' : ''}`}
                            onClick={() => setSelectedCategory('')}
                        >
                            Cours
                        </button>
                        {categories.map(cat => (
                            <button
                                key={cat.id}
                                className={`category-btn ${selectedCategory === cat.slug ? 'active' : ''}`}
                                onClick={() => setSelectedCategory(cat.slug)}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>
                    {categories.length > 4 && (
                        <button
                            className="cat-arrow cat-arrow-right"
                            onClick={() => {
                                const el = document.querySelector('.categories-bar');
                                if (el) el.scrollBy({ left: 200, behavior: 'smooth' });
                            }}
                        >
                            <FiChevronRight />
                        </button>
                    )}
                </div>
            </section>

            {/* Recommendations Section */}
            {user && recommendations.length > 0 && !search && !selectedCategory && (
                <section className="container courses-section">
                    <h2>Recommandé pour vous</h2>
                    <div className="courses-grid">
                        {recommendations.map(course => (
                            <CourseCard key={course.id} course={course} />
                        ))}
                    </div>
                </section>
            )}

            {/* Courses Grid */}
            <section className="container courses-section">
                <h2>{search || selectedCategory ? 'Résultats' : 'Cours récents'}</h2>

                {courses.length === 0 ? (
                    <div className="empty-state">
                        <p>Aucun cours trouvé</p>
                    </div>
                ) : (
                    <div className="courses-grid">
                        {courses.map(course => (
                            <CourseCard key={course.id} course={course} />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
