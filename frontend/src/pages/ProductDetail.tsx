import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import RatingStars from '../components/RatingStars';
import CommentSection from '../components/CommentSection';
import MediaUpload from '../components/MediaUpload';

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [product, setProduct] = useState<any>(null);
  const [ratingStats, setRatingStats] = useState<any>(null);
  const [userRating, setUserRating] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedMedia, setSelectedMedia] = useState(0);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);

  useEffect(() => {
    loadProduct();
  }, [id]);

  const loadProduct = async () => {
    try {
      const data = await api.getProduct(Number(id));
      setProduct(data);
      const stats = await api.getRatingStats(Number(id));
      setRatingStats(stats);
      if (user) {
        try {
          const ur = await api.getUserRating(Number(id));
          setUserRating(ur.score);
        } catch { /* not rated */ }
      }
    } catch {
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleRate = async (score: number) => {
    if (!user) return;
    try {
      await api.rateProduct(Number(id), score);
      setUserRating(score);
      const stats = await api.getRatingStats(Number(id));
      setRatingStats(stats);
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleBuy = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setBuying(true);
    try {
      const result = await api.placeOrder(Number(id), quantity);
      alert(`Order placed! Order #${result.orderId}. Transaction: ${result.transactionId}`);
      loadProduct();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setBuying(false);
    }
  };

  if (loading) return <div className="loading">Loading product...</div>;
  if (!product) return <div className="error">Product not found</div>;

  const isOwner = user && user.id === product.seller_user_id;
  const totalCost = product.price * quantity + product.shipping_cost;

  return (
    <div className="product-detail-page">
      <div className="product-detail-grid">
        <div className="product-media-section">
          {product.media && product.media.length > 0 ? (
            <>
              <div className="media-main">
                {product.media[selectedMedia]?.media_type === 'video' ? (
                  <video src={product.media[selectedMedia].url} controls />
                ) : (
                  <img src={product.media[selectedMedia]?.url} alt={product.title} />
                )}
              </div>
              {product.media.length > 1 && (
                <div className="media-thumbnails">
                  {product.media.map((m: any, i: number) => (
                    <div
                      key={m.id}
                      className={`media-thumb ${i === selectedMedia ? 'active' : ''}`}
                      onClick={() => setSelectedMedia(i)}
                    >
                      {m.media_type === 'video' ? (
                        <div className="video-thumb">Video</div>
                      ) : (
                        <img src={m.url} alt="" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="no-media">No images available</div>
          )}

          {isOwner && (
            <MediaUpload productId={product.id} onUpload={loadProduct} />
          )}
        </div>

        <div className="product-info-section">
          <h1>{product.title}</h1>
          <Link to={`/user/${product.seller_user_id}`} className="seller-link">
            Sold by {product.seller_name}
          </Link>

          {ratingStats && ratingStats.total_ratings > 0 && (
            <div className="rating-display">
              <RatingStars rating={ratingStats.avg_rating || 0} />
              <span className="rating-text">
                {(ratingStats.avg_rating || 0).toFixed(1)} ({ratingStats.total_ratings} ratings)
              </span>
            </div>
          )}

          <div className="price-section">
            <div className="price-main">{product.price.toFixed(2)} MPC</div>
            <div className="price-shipping">
              {product.shipping_cost > 0
                ? `+ ${product.shipping_cost.toFixed(2)} MPC shipping`
                : 'Free shipping'}
            </div>
          </div>

          <div className="product-description">
            <h3>Description</h3>
            <p>{product.description}</p>
          </div>

          <div className="product-meta">
            <span>Category: {product.category}</span>
            <span>Stock: {product.stock > 0 ? `${product.stock} available` : 'Out of stock'}</span>
          </div>

          {!isOwner && product.stock > 0 && (
            <div className="buy-section">
              <div className="quantity-selector">
                <label>Qty:</label>
                <input
                  type="number"
                  min={1}
                  max={product.stock}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(product.stock, parseInt(e.target.value) || 1)))}
                />
              </div>
              <div className="total-cost">
                Total: {totalCost.toFixed(2)} MPC
              </div>
              <button
                className="btn btn-primary btn-lg"
                onClick={handleBuy}
                disabled={buying}
              >
                {buying ? 'Processing...' : 'Buy Now with MPC'}
              </button>
            </div>
          )}

          {isOwner && (
            <div className="owner-actions">
              <Link to={`/edit-product/${product.id}`} className="btn btn-secondary">
                Edit Product
              </Link>
            </div>
          )}

          {user && !isOwner && (
            <div className="user-rating-section">
              <h3>Your Rating</h3>
              <RatingStars rating={userRating} onRate={handleRate} interactive />
            </div>
          )}
        </div>
      </div>

      {ratingStats && ratingStats.total_ratings > 0 && (
        <div className="rating-breakdown">
          <h3>Rating Breakdown</h3>
          <div className="rating-bars">
            {[5, 4, 3, 2, 1].map((star) => {
              const key = ['one', 'two', 'three', 'four', 'five'][star - 1] + '_star';
              const count = ratingStats[key] || 0;
              const pct = ratingStats.total_ratings > 0 ? (count / ratingStats.total_ratings) * 100 : 0;
              return (
                <div key={star} className="rating-bar-row">
                  <span>{star} star</span>
                  <div className="rating-bar">
                    <div className="rating-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span>{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <CommentSection productId={Number(id)} />
    </div>
  );
}
