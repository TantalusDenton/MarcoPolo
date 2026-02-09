import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';

export default function UserProfile() {
  const { id } = useParams<{ id: string }>();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);

  const isOwnProfile = currentUser && currentUser.id === Number(id);

  useEffect(() => {
    loadProfile();
  }, [id]);

  const loadProfile = async () => {
    try {
      const data = await api.getUser(Number(id));
      setProfile(data);
      setBio(data.bio || '');
      const prods = await api.getUserProducts(Number(id));
      setProducts(prods);
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      await api.updateProfile({ bio });
      setEditing(false);
      loadProfile();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  if (loading) return <div className="loading">Loading profile...</div>;
  if (!profile) return <div className="error">User not found</div>;

  return (
    <div className="profile-page">
      <div className="profile-header">
        <div className="profile-avatar">
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt={profile.username} />
          ) : (
            <div className="avatar-placeholder">
              {profile.username.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="profile-info">
          <h1>{profile.username}</h1>
          <span className="profile-role">{profile.role}</span>
          <span className="profile-joined">
            Joined {new Date(profile.createdAt * 1000).toLocaleDateString()}
          </span>
          <p className="profile-wallet">Wallet: {profile.walletAddress}</p>

          {editing ? (
            <div className="profile-edit">
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell others about yourself..."
                rows={3}
              />
              <div className="edit-actions">
                <button className="btn btn-primary" onClick={handleSaveProfile}>Save</button>
                <button className="btn" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <p className="profile-bio">{profile.bio || 'No bio yet.'}</p>
              {isOwnProfile && (
                <button className="btn btn-sm" onClick={() => setEditing(true)}>
                  Edit Profile
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="profile-stats">
        <div className="stat">
          <span className="stat-value">{profile.productCount}</span>
          <span className="stat-label">Products</span>
        </div>
      </div>

      {products.length > 0 && (
        <section className="profile-products">
          <h2>{isOwnProfile ? 'Your' : `${profile.username}'s`} Products</h2>
          <div className="products-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
