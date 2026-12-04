import { Link } from 'react-router-dom';
import { ShoppingCart, Eye } from 'lucide-react';
import { Product } from '../types';
import { useApp } from '../store/AppContext';

// Reusable product presentation with details and add-to-cart actions.
export function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useApp();
  return <article className="product-card"><Link to={`/produit/${product.id}`} className="product-image"><img src={product.image} alt={product.name} /><span className="tag">{product.category}</span><span className={product.stock ? 'stock' : 'stock out'}>{product.stock ? `En stock (${product.stock})` : 'Rupture'}</span></Link><div className="product-body"><small>{product.brand} • {product.socket || 'Performance'}</small>{product.isDemo && <small className="demo-product-note">Démo • Prix indicatif • Image illustrative</small>}<Link to={`/produit/${product.id}`} className="product-name">{product.name}</Link><p>{product.specs}</p><div className="product-footer"><strong>{product.price.toLocaleString('fr-FR')} <em>DT</em></strong><div><Link to={`/produit/${product.id}`} className="icon-button" aria-label="Détails"><Eye size={16} /></Link><button className="button icon-button" onClick={() => addToCart(product)} aria-label="Ajouter au panier" disabled={product.stock === 0}><ShoppingCart size={16} /></button></div></div></div></article>;
}
