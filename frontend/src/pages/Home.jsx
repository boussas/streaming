import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { coursesAPI, categoriesAPI, livestreamAPI, statsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import CourseCard from '../components/CourseCard';
import { FiSearch, FiFilter, FiChevronLeft, FiChevronRight, FiCircle, FiUsers } from 'react-icons/fi';
import './Home.css';
import './LiveStream.css';

export default function Home() {
    const { user } = useAuth();
    const [courses, setCourses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [recommendations, setRecommendations] = useState([]);
    const [liveStreams, setLiveStreams] = useState([]);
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
            const [coursesRes, categoriesRes, liveRes] = await Promise.all([
                coursesAPI.getAll(),
                categoriesAPI.getAll(),
                livestreamAPI.getAll({ status: 'LIVE' }).catch(() => ({ data: { streams: [] } }))
            ]);

            let fetchedCourses = coursesRes.data.courses;

            // Enrich courses with stats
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
                } catch (err) {
                    console.error('Error fetching batch stats:', err);
                }
            }

            setCourses(fetchedCourses);
            setCategories(categoriesRes.data.categories);
            setLiveStreams(liveRes.data.streams || []);
        } catch (error) {
            console.error('Error loading data:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadRecommendations = async () => {
        try {
            const response = await coursesAPI.getRecommendations();
            let recs = response.data.courses;

            if (recs.length > 0) {
                try {
                    const statsRes = await statsAPI.getBatchStats(recs.map(c => c.id));
                    const statsMap = statsRes.data.stats;
                    recs = recs.map(c => {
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

            setRecommendations(recs);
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
            let fetched = response.data.courses;

            if (fetched.length > 0) {
                try {
                    const statsRes = await statsAPI.getBatchStats(fetched.map(c => c.id));
                    const statsMap = statsRes.data.stats;
                    fetched = fetched.map(c => {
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

            setCourses(fetched);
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

            {/* Live Now */}
            {liveStreams.length > 0 && (
                <section className="container live-now-section">
                    <h2>
                        En direct
                        <span className="live-now-badge">
                            <FiCircle className="live-dot" />
                            {liveStreams.length} LIVE
                        </span>
                    </h2>
                    <div className="live-streams-grid">
                        {liveStreams.map(s => (
                            <Link to={`/live/${s.id}`} key={s.id} className="live-stream-card is-live">
                                <div className="live-stream-card-header">
                                    <span className="live-badge">
                                        <FiCircle className="live-dot" /> LIVE
                                    </span>
                                </div>
                                <div className="live-stream-card-body">
                                    <h3>{s.title}</h3>
                                    {s.course && <p>{s.course.title}</p>}
                                </div>
                                <div className="live-stream-card-footer">
                                    <span className="live-stream-teacher">
                                        {s.teacher ? `${s.teacher.firstName} ${s.teacher.lastName}` : 'Professeur'}
                                    </span>
                                    <span className="live-stream-viewers">
                                        <FiUsers /> {s.viewerCount || 0}
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>
            )}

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
