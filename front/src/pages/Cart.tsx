import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';

// Cart totals and shipping are derived from the shared cart lines.
export function Cart() {
  const { cart, total, updateQuantity, removeFromCart, user, authLoading } = useApp();
  const navigate = useNavigate();
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const shipping = total > 2000 ? 0 : 25;

  const continueToCheckout = () => {
    if (!user) {
      navigate('/connexion', { state: { returnTo: '/panier' } });
      return;
    }
    setCheckoutMessage('Votre session est active. La validation des commandes n’est pas encore disponible.');
  };

  return <section className="container page"><div className="cart-heading"><div><span className="eyebrow">Votre sélection</span><h1>Panier <small>{cart.reduce((count, line) => count + line.quantity, 0)} articles</small></h1></div><Link to="/catalogue" className="text-link">Continuer mes achats <ArrowRight size={15} /></Link></div>{cart.length === 0 ? <div className="empty"><ShoppingBag size={38} /><h2>Votre panier est vide</h2><p>Ajoutez des composants pour commencer votre configuration.</p><Link to="/catalogue" className="button">Explorer le catalogue</Link></div> : <>{cart.some(({ product }) => product.isDemo) && <p className="demo-product-note">Ce panier contient des produits de démonstration : prix et stocks indicatifs, photos illustratives.</p>}<div className="cart-layout"><div className="cart-lines">{cart.map(({ product, quantity }) => <div className="cart-line" key={product.id}><img src={product.image} alt="" /><div className="cart-line-info"><small>{product.category}</small><Link to={`/produit/${product.id}`}>{product.name}</Link><span>{product.price.toLocaleString('fr-FR')} DT</span></div><div className="quantity"><button onClick={() => updateQuantity(product.id, quantity - 1)}><Minus size={14} /></button><b>{quantity}</b><button onClick={() => updateQuantity(product.id, quantity + 1)}><Plus size={14} /></button></div><strong>{(product.price * quantity).toLocaleString('fr-FR')} DT</strong><button className="remove" onClick={() => removeFromCart(product.id)}><Trash2 size={17} /></button></div>)}</div><aside className="order-summary"><h3>Résumé de commande</h3><div><span>Sous-total</span><b>{total.toLocaleString('fr-FR')} DT</b></div><div><span>Livraison</span><b>{shipping ? `${shipping} DT` : 'Offerte'}</b></div><hr /><div className="grand-total"><span>Total TTC</span><b>{(total + shipping).toLocaleString('fr-FR')} DT</b></div><button className="button wide" disabled={authLoading} onClick={continueToCheckout}>{authLoading ? 'Vérification de la session...' : user ? 'Continuer la commande' : 'Se connecter pour commander'} <ArrowRight size={16} /></button>{checkoutMessage && <p className="auth-error" role="status">{checkoutMessage}</p>}<small className="secure">Paiement sécurisé • Facture tunisienne</small></aside></div></>}</section>;
}
