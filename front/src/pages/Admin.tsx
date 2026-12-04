import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertTriangle, Boxes, Users } from 'lucide-react';
import { getAdminSummary, AdminSummary } from '../services/adminApi';
import { useApp } from '../store/AppContext';

export function Admin() {
  const { user, authLoading, products } = useApp();
  const location = useLocation();
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState('');
  // This guard is for navigation only; the API enforces the actual permission.
  const canAccessAdmin = user && ['SuperAdmin', 'DigitalTeam'].includes(user.role);

  useEffect(() => {
    if (!canAccessAdmin) return;

    getAdminSummary().then(setSummary).catch((requestError: unknown) => {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de charger le tableau de bord.');
    });
  }, [canAccessAdmin]);

  if (authLoading) return <section className="container page"><p>Vérification de la session...</p></section>;
  if (!user) return <Navigate to="/connexion" replace state={{ returnTo: location.pathname }} />;
  // This frontend guard improves navigation; the backend still enforces the admin role.
  if (!canAccessAdmin) return <Navigate to="/dashboard" replace />;

  const lowStockProducts = products.filter((product) => product.stock <= 5);

  return (
    <section className="container page">
      <div className="dashboard-welcome">
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Vue d’ensemble.</h1>
          <p>Données actuelles du catalogue et des comptes clients.</p>
        </div>
      </div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <div className="admin-kpis">
        <div>
          <span><Users size={17} /> Clients</span>
          <strong>{summary?.customers ?? '…'}</strong>
        </div>
        <div>
          <span><Boxes size={17} /> Produits en catalogue</span>
          <strong>{summary?.products ?? '…'}</strong>
        </div>
        <div>
          <span><AlertTriangle size={17} /> Produits en stock faible</span>
          <strong>{summary?.lowStockProducts ?? '…'}</strong>
          <small>5 unités ou moins</small>
        </div>
      </div>
      <div className="admin-grid">
        <div className="admin-panel alert-panel">
          <div className="panel-title"><h3>Alertes stock</h3><AlertTriangle size={17} /></div>
          {lowStockProducts.length ? lowStockProducts.map((product) => (
            <div className="stock-alert" key={product.id}>
              <b>{product.name}</b>
              <span>{product.stock} unités restantes</span>
            </div>
          )) : <p>Aucun produit en stock faible.</p>}
        </div>
        <div className="admin-panel">
          <div className="panel-title"><h3>Commandes</h3></div>
          <p>La gestion des commandes n’est pas encore configurée.</p>
        </div>
      </div>
    </section>
  );
}
