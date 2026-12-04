import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Category } from '../types';
import { ProductCard } from '../components/ProductCard';
import { SectionTitle } from '../components/SectionTitle';
import { useApp } from '../store/AppContext';

// Filter and sort the shared product list locally as the customer changes controls.
export function Catalogue() {
  const { products, productsLoading, productsError } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'Toutes'>('Toutes');
  const [sort, setSort] = useState('featured');
  const categories: Array<Category | 'Toutes'> = ['Toutes', 'CPU', 'GPU', 'Carte mère', 'RAM', 'Stockage', 'Alimentation', 'Boîtier'];
  const filtered = useMemo(() => products
    .filter((product) => (category === 'Toutes' || product.category === category) && `${product.name} ${product.brand}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sort === 'price' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : 0), [products, category, query, sort]);

  return <section className="container page">
    <SectionTitle eyebrow="Catalogue composants" title="Trouvez les bonnes pièces." />
    <div className="catalogue-toolbar"><div className="search"><Search size={18} /><input placeholder="Rechercher un composant..." value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button onClick={() => setQuery('')} aria-label="Effacer la recherche"><X size={15} /></button>}</div><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Tri : Pertinence</option><option value="price">Prix croissant</option><option value="price-desc">Prix décroissant</option></select></div>
    <div className="catalogue-layout"><aside className="filters"><h3><SlidersHorizontal size={17} /> Filtrer</h3><label>Catégorie</label>{categories.map((item) => <button key={item} className={category === item ? 'filter active' : 'filter'} onClick={() => setCategory(item)}>{item}<span>{item === 'Toutes' ? products.length : products.filter((product) => product.category === item).length}</span></button>)}<div className="filter-note"><strong>Besoin d'aide ?</strong><p>Utilisez le PC Builder pour une sélection guidée.</p></div></aside>
      <div className="catalogue-results">{productsLoading ? <div className="empty">Chargement du catalogue...</div> : productsError ? <div className="empty"><h3>Catalogue indisponible</h3><p>{productsError}</p></div> : <><div className="results-meta"><span><b>{filtered.length}</b> composants</span>{category !== 'Toutes' && <button className="chip" onClick={() => setCategory('Toutes')}>{category} <X size={13} /></button>}</div><div className="product-grid">{filtered.map((product) => <ProductCard key={product.id} product={product} />)}</div>{filtered.length === 0 && <div className="empty"><Search size={30} /><h3>Aucun composant trouvé</h3><p>{products.length ? 'Essayez un autre terme ou retirez les filtres.' : 'Aucun produit n’est actuellement disponible.'}</p></div>}</>}</div>
    </div>
  </section>;
}
