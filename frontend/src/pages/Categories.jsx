import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { categoriesAPI } from '../services/api';
import { FiFolder, FiSearch } from 'react-icons/fi';
import './Categories.css';

export default function Categories() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    useEffect(() => {
        loadCategories();
    }, []);

    const loadCategories = async () => {
        try {
            const res = await categoriesAPI.getAll();
            setCategories(res.data.categories);
        } catch (error) {
            console.error('Error loading categories:', error);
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

    // Color palette for category cards
    const colors = [
        '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
        '#f97316', '#eab308', '#22c55e', '#06b6d4',
        '#3b82f6', '#a855f7', '#14b8a6', '#e11d48'
    ];

    const filteredCategories = categories.filter(cat =>
        cat.name.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="categories-page container">
            <h1 className="page-title">Catégories</h1>
            <p className="page-subtitle">Explorez nos cours par domaine</p>

            <div className="categories-search">
                <FiSearch className="categories-search-icon" />
                <input
                    type="text"
                    className="categories-search-input"
                    placeholder="Rechercher une catégorie..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            {filteredCategories.length === 0 ? (
                <div className="empty-state">
                    <p>{search ? 'Aucune catégorie trouvée.' : 'Aucune catégorie disponible.'}</p>
                </div>
            ) : (
                <div className="categories-grid">
                    {filteredCategories.map((cat, index) => (
                        <Link
                            to={`/categories/${cat.slug}`}
                            key={cat.id}
                            className="category-card"
                            style={{ '--accent': colors[index % colors.length] }}
                        >
                            <div className="category-icon">
                                <FiFolder />
                            </div>
                            <h3 className="category-name">{cat.name}</h3>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
