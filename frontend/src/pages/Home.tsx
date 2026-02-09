import { useState, useEffect } from 'react';
import { api } from '../services/api';
import ProductCard from '../components/ProductCard';

export default function Home() {
  const [products, setProducts] = useState<any[]>([]);
  const [coinInfo, setCoinInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<any>(null);

  useEffect(() => {
    loadProducts();
    loadCoinInfo();
  }, [page]);

  const loadProducts = async () => {
    try {
      const data = await api.getProducts({ page: String(page), limit: '20' });
      setProducts(data.products);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCoinInfo = async () => {
    try {
      const info = await api.getCoinInfo();
      setCoinInfo(info);
    } catch {
      // non-critical
    }
  };

  return (
    <div className="home-page">
      {coinInfo && (
        <div className="coin-banner">
          <div className="coin-banner-inner">
            <div className="coin-stat">
              <span className="coin-label">MPC Price</span>
              <span className="coin-value">${coinInfo.price.toFixed(4)}</span>
            </div>
            <div className="coin-stat">
              <span className="coin-label">Circulating</span>
              <span className="coin-value">{Math.floor(coinInfo.circulatingSupply).toLocaleString()} MPC</span>
            </div>
            <div className="coin-stat">
              <span className="coin-label">Total Staked</span>
              <span className="coin-value">{Math.floor(coinInfo.totalStaked).toLocaleString()} MPC</span>
            </div>
            <div className="coin-stat">
              <span className="coin-label">Blocks</span>
              <span className="coin-value">{coinInfo.blockHeight}</span>
            </div>
          </div>
        </div>
      )}

      <div className="hero-section">
        <h1>Welcome to MarcoPolo</h1>
        <p>The decentralized marketplace owned by its users. Buy, sell, and stake MPC to participate in the future of commerce.</p>
      </div>

      <section className="products-section">
        <h2>Latest Products</h2>
        {loading ? (
          <div className="loading">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <p>No products yet. Be the first to list something!</p>
          </div>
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
                  onClick={() => setPage(page - 1)}
                  className="btn"
                >
                  Previous
                </button>
                <span>Page {page} of {pagination.pages}</span>
                <button
                  disabled={page >= pagination.pages}
                  onClick={() => setPage(page + 1)}
                  className="btn"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
