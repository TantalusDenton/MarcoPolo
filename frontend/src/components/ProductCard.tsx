import { Link } from 'react-router-dom';

interface ProductCardProps {
  product: {
    id: number;
    title: string;
    price: number;
    shipping_cost: number;
    thumbnail?: string;
    avg_rating?: number;
    rating_count?: number;
    seller_name?: string;
    category?: string;
  };
}

export default function ProductCard({ product }: ProductCardProps) {
  return (
    <Link to={`/product/${product.id}`} className="product-card">
      <div className="product-card-image">
        {product.thumbnail ? (
          <img src={product.thumbnail} alt={product.title} />
        ) : (
          <div className="product-card-placeholder">No Image</div>
        )}
      </div>
      <div className="product-card-body">
        <h3 className="product-card-title">{product.title}</h3>
        <div className="product-card-price">
          <span className="price">{product.price.toFixed(2)} MPC</span>
          {product.shipping_cost > 0 && (
            <span className="shipping">+{product.shipping_cost.toFixed(2)} shipping</span>
          )}
        </div>
        {product.avg_rating != null && product.rating_count! > 0 && (
          <div className="product-card-rating">
            <span className="stars">
              {[1, 2, 3, 4, 5].map(s => (
                <span key={s} className={s <= Math.round(product.avg_rating!) ? 'star-filled' : 'star-empty'}>
                  {s <= Math.round(product.avg_rating!) ? '\u2605' : '\u2606'}
                </span>
              ))}
            </span>
            <span className="rating-count"> {product.avg_rating!.toFixed(1)} ({product.rating_count})</span>
          </div>
        )}
        {product.seller_name && (
          <div className="product-card-seller">by {product.seller_name}</div>
        )}
      </div>
    </Link>
  );
}
