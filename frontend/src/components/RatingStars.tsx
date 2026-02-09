interface RatingStarsProps {
  rating: number;
  onRate?: (score: number) => void;
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export default function RatingStars({ rating, onRate, interactive = false, size = 'md' }: RatingStarsProps) {
  const stars = [1, 2, 3, 4, 5];

  return (
    <div className={`rating-stars rating-${size}`}>
      {stars.map((star) => (
        <span
          key={star}
          className={`star ${star <= Math.round(rating) ? 'filled' : 'empty'} ${interactive ? 'interactive' : ''}`}
          onClick={() => interactive && onRate?.(star)}
          role={interactive ? 'button' : undefined}
          tabIndex={interactive ? 0 : undefined}
          onKeyDown={(e) => {
            if (interactive && (e.key === 'Enter' || e.key === ' ')) {
              onRate?.(star);
            }
          }}
        >
          {star <= Math.round(rating) ? '\u2605' : '\u2606'}
        </span>
      ))}
    </div>
  );
}
