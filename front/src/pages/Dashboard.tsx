import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, Box, Clock3, Heart } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { getMyOrders } from '../services/orderApi';
import { Order } from '../types';

const orderStatusLabels: Record<Order['status'], string> = {
  Pending: 'En attente',
  Confirmed: 'Confirmée',
  Preparing: 'En préparation',
  Shipped: 'Expédiée',
  Delivered: 'Livrée',
  Cancelled: 'Annulée',
};

// Show the signed-in user's account overview and link back to the PC Builder.
export function Dashboard() {
  const { user, authLoading, authError } = useApp();
  const location = useLocation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState('');

  useEffect(() => {
    if (!user || authError) return;
    getMyOrders().then(setOrders).catch((requestError: unknown) => {
      setOrdersError(requestError instanceof Error ? requestError.message : 'Impossible de charger vos commandes.');
    });
  }, [user?.email, authError]);

  if (authLoading) {
    return <section className="container page"><p>Vérification de la session...</p></section>;
  }

  if (authError) {
    return <section className="container page"><p role="alert">La session ne peut pas être vérifiée pour le moment. Réessayez avec le bouton ci-dessus.</p></section>;
  }

  if (!user) {
    return <Navigate to="/connexion" replace state={{ returnTo: location.pathname }} />;
  }

  return <section className="container page">
    <div className="dashboard-welcome">
      <div><span className="eyebrow">Espace personnel</span><h1>Bonjour, {user.firstName}.</h1><p>{user.email}</p></div>
    </div>
    <div className="dashboard-grid">
      <div className="dashboard-card highlight"><div className="card-icon"><Heart size={19} /></div><span>Configurations sauvegardées</span><strong>0</strong><small>Vous n’avez pas encore de configuration sauvegardée.</small></div>
      <div className="dashboard-card"><div className="card-icon"><Box size={19} /></div><span>Commandes en cours</span><strong>{orders.filter((order) => !['Delivered', 'Cancelled'].includes(order.status)).length}</strong><small>Commandes non terminées.</small></div>
      <div className="dashboard-card"><div className="card-icon"><Clock3 size={19} /></div><span>Commandes précédentes</span><strong>{orders.length}</strong><small>Historique de vos commandes.</small></div>
    </div>
    <div className="dashboard-section">
      <div className="section-title"><h2>Mes commandes</h2><Link to="/catalogue" className="text-link">Continuer mes achats <ArrowRight size={14} /></Link></div>
      {ordersError && <p className="auth-error" role="alert">{ordersError}</p>}
      {orders.length ? <div className="customer-orders">{orders.map((order) => <article className="customer-order" key={order.id}>
        <div><b>{order.orderNumber}</b><small>{order.createdAt ? new Date(order.createdAt).toLocaleDateString('fr-FR') : 'Date indisponible'}</small></div>
        <span>{orderStatusLabels[order.status]}</span>
        <strong>{order.total.toLocaleString('fr-FR')} DT</strong>
      </article>)}</div> : <div className="empty"><Box size={30} /><h3>Aucune commande</h3><p>Vos commandes enregistrées apparaîtront ici.</p><Link to="/catalogue" className="button">Explorer le catalogue</Link></div>}
      <div className="dashboard-section saved-build-placeholder"><div className="section-title"><h2>Mes configurations récentes</h2><Link to="/pc-builder" className="text-link">Nouvelle configuration <ArrowRight size={14} /></Link></div><div className="empty"><Heart size={24} /><p>Aucune configuration sauvegardée.</p><Link to="/pc-builder" className="button">Ouvrir PC Builder</Link></div></div>
    </div>
  </section>;
}
