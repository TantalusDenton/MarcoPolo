import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface Comment {
  id: number;
  text: string;
  username: string;
  avatar_url?: string;
  created_at: number;
  user_id: number;
}

interface CommentSectionProps {
  productId: number;
}

export default function CommentSection({ productId }: CommentSectionProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadComments();
  }, [productId]);

  const loadComments = async () => {
    try {
      const data = await api.getComments(productId);
      setComments(data);
    } catch (err) {
      console.error('Failed to load comments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const comment = await api.addComment(productId, newComment.trim());
      setComments([comment, ...comments]);
      setNewComment('');
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteComment(id);
      setComments(comments.filter((c) => c.id !== id));
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const formatDate = (ts: number) => {
    return new Date(ts * 1000).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) return <div className="loading">Loading comments...</div>;

  return (
    <div className="comment-section">
      <h3>Comments ({comments.length})</h3>

      {user && (
        <form className="comment-form" onSubmit={handleSubmit}>
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Write a comment..."
            rows={3}
          />
          <button type="submit" className="btn btn-primary" disabled={!newComment.trim()}>
            Post Comment
          </button>
        </form>
      )}

      <div className="comments-list">
        {comments.length === 0 ? (
          <p className="no-comments">No comments yet. Be the first to comment!</p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="comment">
              <div className="comment-header">
                <strong>{comment.username}</strong>
                <span className="comment-date">{formatDate(comment.created_at)}</span>
                {user && user.id === comment.user_id && (
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(comment.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
              <p className="comment-text">{comment.text}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
