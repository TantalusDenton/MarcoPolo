import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import ProductCard from '../components/ProductCard';

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [pagination, setPagination] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const sortBy = searchParams.get('sortBy') || 'relevance';
  const page = parseInt(searchParams.get('page') || '1');

  useEffect(() => {
    if (q) {
      searchProducts();
    }
    loadCategories();
  }, [q, category, sortBy, page]);

  const searchProducts = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { q, page: String(page) };
      if (category) params.category = category;
      if (sortBy) params.sortBy = sortBy;
      const data = await api.search(params);
      setProducts(data.products);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const cats = await api.getCategories();
      setCategories(cats);
    } catch { /* ignore */ }
  };

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '1');
    setSearchParams(params);
  };

  return (
    <div className="search-page">
      <div className="search-header">
        <h1>Search Results {q && <span>for "{q}"</span>}</h1>
        {pagination && <p>{pagination.total} results found</p>}
      </div>

      <div className="search-layout">
        <aside className="search-filters">
          <h3>Filters</h3>

          <div className="filter-group">
            <label>Category</label>
            <select
              value={category}
              onChange={(e) => updateFilter('category', e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c: any) => (
                <option key={c.category} value={c.category}>
                  {c.category} ({c.count})
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Sort By</label>
            <select
              value={sortBy}
              onChange={(e) => updateFilter('sortBy', e.target.value)}
            >
              <option value="relevance">Relevance</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </aside>

        <main className="search-results">
          {loading ? (
            <div className="loading">Searching...</div>
          ) : !q ? (
            <div className="empty-state">Enter a search query to find products.</div>
          ) : products.length === 0 ? (
            <div className="empty-state">No products found for "{q}".</div>
          ) : (
            <>
              <div className="products-grid">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {pagination && pagination.pages > 1 && (
                <div className="pagination">
                  <button
                    disabled={page <= 1}
                    onClick={() => updateFilter('page', String(page - 1))}
                    className="btn"
                  >
                    Previous
                  </button>
                  <span>Page {page} of {pagination.pages}</span>
                  <button
                    disabled={page >= pagination.pages}
                    onClick={() => updateFilter('page', String(page + 1))}
                    className="btn"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
