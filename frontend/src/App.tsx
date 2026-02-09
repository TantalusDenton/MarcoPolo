import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ProductDetail from './pages/ProductDetail';
import CreateProduct from './pages/CreateProduct';
import UserProfile from './pages/UserProfile';
import Wallet from './pages/Wallet';
import Search from './pages/Search';
import Orders from './pages/Orders';
import EditProduct from './pages/EditProduct';
import { useAuth } from './context/AuthContext';

export default function App() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner" />
        <p>Loading MarcoPolo...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/create-product" element={<CreateProduct />} />
          <Route path="/edit-product/:id" element={<EditProduct />} />
          <Route path="/user/:id" element={<UserProfile />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/search" element={<Search />} />
          <Route path="/orders" element={<Orders />} />
        </Routes>
      </main>
      <footer className="footer">
        <p>MarcoPolo - Decentralized Marketplace Owned By Its Users</p>
      </footer>
    </div>
  );
}
