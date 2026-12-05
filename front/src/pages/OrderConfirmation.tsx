import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Order } from '../types';
import { getOrder } from '../services/orderApi';
import { useApp } from '../store/AppContext';

export function OrderConfirmation() {
  const { orderId = '' } = useParams();
  const location = useLocation();
  const { user, authLoading, authError } = useApp();
  const initialOrder = (location.state as { order?: Order } | null)?.order;
  const [order, setOrder] = useState<Order | null>(initialOrder ?? null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || authError || order) return;
    getOrder(orderId).then(setOrder).catch((requestError: unknown) => {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de charger la commande.');
    });
  }, [user?.email, authError, orderId, order]);

  if (authLoading) return <section className="container page"><p>Vérification de la session...</p></section>;
  if (authError) return <section className="container page"><p role="alert">La session ne peut pas être vérifiée pour le moment. Réessayez avec le bouton ci-dessus.</p></section>;
  if (!user) return <Navigate to="/connexion" replace state={{ returnTo: location.pathname }} />;
  if (error) return <section className="container page"><div className="empty"><h1>Commande introuvable</h1><p>{error}</p><Link to="/dashboard" className="button">Voir mes commandes</Link></div></section>;
  if (!order) return <section className="container page"><p>Chargement de la commande...</p></section>;

  return <section className="container page order-confirmation">
    <div className="confirmation-card">
      <CheckCircle2 size={42} />
      <span className="eyebrow">Commande enregistrée</span>
      <h1>Merci pour votre commande.</h1>
      <p>Référence <strong>{order.orderNumber}</strong>. Votre commande est en attente de confirmation par DigitalTeam.</p>
      <div className="confirmation-details">
        <div><span>Montant à régler à la livraison</span><strong>{order.total.toLocaleString('fr-FR')} DT</strong></div>
        <div><span>Adresse</span><strong>{order.delivery.address}, {order.delivery.city} {order.delivery.postalCode}</strong></div>
        <div><span>Téléphone</span><strong>{order.customer.phoneNumber}</strong></div>
      </div>
      <Link to="/dashboard" className="button">Consulter mes commandes</Link>
    </div>
  </section>;
}
