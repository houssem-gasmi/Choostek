import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { Home } from '../pages/Home';
import { Catalogue } from '../pages/Catalogue';
import { ProductDetail } from '../pages/ProductDetail';
import { Builder } from '../pages/Builder';
import { Cart } from '../pages/Cart';
import { Auth } from '../pages/Auth';
import { Dashboard } from '../pages/Dashboard';
import { Admin } from '../pages/Admin';
import { ForgotPassword } from '../pages/ForgotPassword';
import { Report } from '../pages/Report';
import { OrderConfirmation } from '../pages/OrderConfirmation';

// Central route map keeps navigation separate from page implementation.
export function App() { return <Routes><Route element={<Layout />}><Route path="/" element={<Home />} /><Route path="/catalogue" element={<Catalogue />} /><Route path="/produit/:id" element={<ProductDetail />} /><Route path="/pc-builder" element={<Builder />} /><Route path="/panier" element={<Cart />} /><Route path="/commande/:orderId" element={<OrderConfirmation />} /><Route path="/signalement" element={<Report />} /><Route path="/connexion" element={<Auth />} /><Route path="/inscription" element={<Auth register />} /><Route path="/mot-de-passe-oublie" element={<ForgotPassword />} /><Route path="/reset-password" element={<ForgotPassword />} /><Route path="/dashboard" element={<Dashboard />} /><Route path="/admin" element={<Admin />} /><Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>; }
