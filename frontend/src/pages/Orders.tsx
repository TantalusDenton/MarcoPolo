import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'orders' | 'sales'>('orders');
  const [loading, setLoading] = useState(true);

  const isSeller = user?.role === 'seller' || user?.role === 'both';

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const orderData = await api.getMyOrders();
      setOrders(orderData);
      if (isSeller) {
        const salesData = await api.getMySales();
        setSales(salesData);
      }
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (orderId: number, status: string) => {
    try {
      await api.updateOrderStatus(orderId, status);
      loadData();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  if (!user) return <div className="auth-page"><p>Please log in to view orders.</p></div>;
  if (loading) return <div className="loading">Loading orders...</div>;

  const formatDate = (ts: number) =>
    new Date(ts * 1000).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
    });

  const statusBadge = (status: string) => (
    <span className={`status-badge status-${status}`}>{status}</span>
  );

  return (
    <div className="orders-page">
      <h1>Orders</h1>

      {isSeller && (
        <div className="tab-bar">
          <button
            className={`tab ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            My Purchases
          </button>
          <button
            className={`tab ${activeTab === 'sales' ? 'active' : ''}`}
            onClick={() => setActiveTab('sales')}
          >
            My Sales
          </button>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="orders-list">
          {orders.length === 0 ? (
            <div className="empty-state">No purchases yet.</div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="order-card">
                <div className="order-header">
                  <span>Order #{order.id}</span>
                  {statusBadge(order.status)}
                  <span>{formatDate(order.created_at)}</span>
                </div>
                <div className="order-body">
                  <div className="order-product">
                    {order.product_thumbnail && (
                      <img src={order.product_thumbnail} alt="" className="order-thumb" />
                    )}
                    <div>
                      <Link to={`/product/${order.product_id}`}>
                        <strong>{order.product_title}</strong>
                      </Link>
                      <p>Qty: {order.quantity} | Seller: {order.seller_name}</p>
                    </div>
                  </div>
                  <div className="order-total">
                    <div>{order.total_price.toFixed(2)} MPC</div>
                    {order.shipping_cost > 0 && (
                      <div className="shipping-cost">+{order.shipping_cost.toFixed(2)} shipping</div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'sales' && (
        <div className="orders-list">
          {sales.length === 0 ? (
            <div className="empty-state">No sales yet.</div>
          ) : (
            sales.map((order) => (
              <div key={order.id} className="order-card">
                <div className="order-header">
                  <span>Sale #{order.id}</span>
                  {statusBadge(order.status)}
                  <span>{formatDate(order.created_at)}</span>
                </div>
                <div className="order-body">
                  <div className="order-product">
                    <div>
                      <Link to={`/product/${order.product_id}`}>
                        <strong>{order.product_title}</strong>
                      </Link>
                      <p>Qty: {order.quantity} | Buyer: {order.buyer_name}</p>
                    </div>
                  </div>
                  <div className="order-actions">
                    <div>{order.total_price.toFixed(2)} MPC</div>
                    {order.status === 'confirmed' && (
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => updateStatus(order.id, 'shipped')}
                      >
                        Mark Shipped
                      </button>
                    )}
                    {order.status === 'shipped' && (
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => updateStatus(order.id, 'delivered')}
                      >
                        Mark Delivered
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
