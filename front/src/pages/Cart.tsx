import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createOrder } from '../services/orderApi';
import { ProductImage } from '../components/ProductImage';

export function Cart() {
  const { cart, total, updateQuantity, removeFromCart, user, authLoading, authError, retrySession } = useApp();
  const navigate = useNavigate();
  const [delivery, setDelivery] = useState({ address: '', city: '', postalCode: '', phoneNumber: '' });
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const shipping = total > 2000 ? 0 : 25;

  useEffect(() => {
    if (user?.phoneNumber) setDelivery((current) => ({ ...current, phoneNumber: user.phoneNumber ?? '' }));
  }, [user?.phoneNumber]);

  const handleCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || authError || cart.length === 0) return;
    setCheckoutError('');
    setCheckoutLoading(true);
    try {
      const order = await createOrder({
        items: cart.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        delivery,
      });
      cart.forEach(({ product }) => removeFromCart(product.id));
      navigate(`/commande/${encodeURIComponent(order.id)}`, { state: { order } });
    } catch (requestError) {
      setCheckoutError(requestError instanceof Error ? requestError.message : 'Impossible d’enregistrer la commande.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const continueToCheckout = () => {
    if (authError) {
      void retrySession();
      return;
    }
    if (!user) navigate('/connexion', { state: { returnTo: '/panier' } });
  };

  return <section className="container page">
    <div className="cart-heading">
      <div><span className="eyebrow">Votre sélection</span><h1>Panier <small>{cart.reduce((count, line) => count + line.quantity, 0)} articles</small></h1></div>
      <Link to="/catalogue" className="text-link">Continuer mes achats <ArrowRight size={15} /></Link>
    </div>
    {cart.length === 0 ? <div className="empty"><ShoppingBag size={38} /><h2>Votre panier est vide</h2><p>Ajoutez des composants pour commencer votre configuration.</p><Link to="/catalogue" className="button">Explorer le catalogue</Link></div> : <>
      {cart.some(({ product }) => product.isDemo) && <p className="demo-product-note">Ce panier contient des produits de démonstration : prix et stocks indicatifs, photos illustratives.</p>}
      <div className="cart-layout">
        <div className="cart-lines">{cart.map(({ product, quantity }) => <div className="cart-line" key={product.id}>
          <ProductImage src={product.image} alt="" />
          <div className="cart-line-info"><small>{product.category}</small><Link to={`/produit/${product.id}`}>{product.name}</Link><span>{product.price.toLocaleString('fr-FR')} DT</span></div>
          <div className="quantity"><button aria-label={`Diminuer ${product.name}`} onClick={() => updateQuantity(product.id, quantity - 1)}><Minus size={14} /></button><b>{quantity}</b><button aria-label={`Augmenter ${product.name}`} onClick={() => updateQuantity(product.id, quantity + 1)}><Plus size={14} /></button></div>
          <strong>{(product.price * quantity).toLocaleString('fr-FR')} DT</strong>
          <button className="remove" aria-label={`Retirer ${product.name}`} onClick={() => removeFromCart(product.id)}><Trash2 size={17} /></button>
        </div>)}</div>
        <aside className="order-summary">
          <h3>Résumé de commande</h3>
          <div><span>Sous-total</span><b>{total.toLocaleString('fr-FR')} DT</b></div>
          <div><span>Livraison</span><b>{shipping ? `${shipping} DT` : 'Offerte'}</b></div>
          <hr />
          <div className="grand-total"><span>Total à la livraison</span><b>{(total + shipping).toLocaleString('fr-FR')} DT</b></div>
          {user ? <form className="checkout-form" onSubmit={handleCheckout}>
            <h3>Coordonnées de livraison</h3>
            <label>Adresse<input value={delivery.address} onChange={(event) => setDelivery({ ...delivery, address: event.target.value })} required minLength={5} maxLength={500} autoComplete="street-address" /></label>
            <label>Ville<input value={delivery.city} onChange={(event) => setDelivery({ ...delivery, city: event.target.value })} required minLength={2} maxLength={100} autoComplete="address-level2" /></label>
            <label>Code postal<input value={delivery.postalCode} onChange={(event) => setDelivery({ ...delivery, postalCode: event.target.value })} required minLength={2} maxLength={20} autoComplete="postal-code" /></label>
            <label>Téléphone de livraison<input type="tel" value={delivery.phoneNumber} onChange={(event) => setDelivery({ ...delivery, phoneNumber: event.target.value })} required minLength={6} maxLength={40} autoComplete="tel" /></label>
            <p className="checkout-payment-note">Paiement à la livraison. Le montant sera réglé au livreur.</p>
            {checkoutError && <p className="auth-error" role="alert">{checkoutError}</p>}
            <button className="button wide" disabled={checkoutLoading || authLoading || Boolean(authError)}>{checkoutLoading ? 'Enregistrement...' : 'Confirmer la commande'}</button>
          </form> : <button className="button wide" disabled={authLoading} onClick={continueToCheckout}>{authLoading ? 'Vérification de la session...' : authError ? 'Réessayer la session' : 'Se connecter pour commander'} <ArrowRight size={16} /></button>}
        </aside>
      </div>
    </>}
  </section>;
}
