import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertTriangle, Boxes, ClipboardList, MessageSquareWarning, PackageCheck, Plus, Save, Users, X } from 'lucide-react';
import { AdminSummary, createProduct, deleteProduct, getAdminOrders, getAdminSummary, ProductInput, updateOrderStatus, updateProduct } from '../services/adminApi';
import { getReports, updateReportStatus } from '../services/reportApi';
import { useApp } from '../store/AppContext';
import { ProductImage } from '../components/ProductImage';
import { Category, Order, OrderStatus, Product, SupportReport, SupportReportStatus } from '../types';

const categories: Category[] = ['CPU', 'GPU', 'Carte mère', 'RAM', 'Stockage', 'Alimentation', 'Boîtier'];
const orderStatuses: OrderStatus[] = ['Pending', 'Confirmed', 'Preparing', 'Shipped', 'Delivered', 'Cancelled'];
const reportStatuses: SupportReportStatus[] = ['New', 'Contacted', 'Resolved'];
const orderStatusLabels: Record<OrderStatus, string> = {
  Pending: 'En attente',
  Confirmed: 'Confirmée',
  Preparing: 'En préparation',
  Shipped: 'Expédiée',
  Delivered: 'Livrée',
  Cancelled: 'Annulée',
};
const reportStatusLabels: Record<SupportReportStatus, string> = {
  New: 'Nouveau',
  Contacted: 'Contacté',
  Resolved: 'Résolu',
};
const reportCategoryLabels: Record<SupportReport['category'], string> = {
  Product: 'Produit',
  Order: 'Commande',
  Account: 'Compte',
  Other: 'Autre',
};
const emptyProduct: ProductInput = {
  productId: '',
  name: '',
  brand: '',
  category: 'CPU',
  price: 0,
  stock: 0,
  specs: '',
  image: '',
  wattage: undefined,
  socket: '',
};

export function Admin() {
  const { user, authLoading, authError, products, productsError, refreshProducts } = useApp();
  const location = useLocation();
  const canAccessAdmin = user?.role === 'DigitalTeam';
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reports, setReports] = useState<SupportReport[]>([]);
  const [error, setError] = useState('');
  const [productError, setProductError] = useState('');
  const [loading, setLoading] = useState(true);
  const [productForm, setProductForm] = useState<ProductInput>(emptyProduct);
  const productFormRef = useRef<HTMLFormElement>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [productCategory, setProductCategory] = useState<Category | 'All'>('All');

  const refreshAdminData = useCallback(async () => {
    const [nextSummary, nextOrders, nextReports] = await Promise.all([
      getAdminSummary(),
      getAdminOrders(),
      getReports(),
    ]);
    setSummary(nextSummary);
    setOrders(nextOrders);
    setReports(nextReports);
  }, []);

  useEffect(() => {
    if (!canAccessAdmin || authError) return;
    let active = true;
    setLoading(true);
    refreshAdminData()
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Impossible de charger le tableau de bord.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authError, canAccessAdmin, refreshAdminData]);

  if (authLoading) return <section className="container page"><p>Vérification de la session...</p></section>;
  if (authError) return <section className="container page"><p role="alert">La session ne peut pas être vérifiée pour le moment. Réessayez avec le bouton ci-dessus.</p></section>;
  if (!user) return <Navigate to="/connexion" replace state={{ returnTo: location.pathname }} />;
  if (!canAccessAdmin) return <Navigate to="/dashboard" replace />;

  const resetProductForm = () => {
    setProductForm(emptyProduct);
    setEditingProductId(null);
    setProductError('');
  };

  const editProduct = (product: Product) => {
    setEditingProductId(product.id);
    setProductForm({
      productId: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      price: product.price,
      stock: product.stock,
      specs: product.specs,
      image: product.image,
      wattage: product.wattage,
      socket: product.socket ?? '',
    });
    setProductError('');
    productFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleProductSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProductError('');
    setSavingProduct(true);
    const { productId, ...details } = productForm;
    try {
      if (editingProductId) await updateProduct(editingProductId, details);
      else await createProduct({ ...productForm, productId });
      resetProductForm();
      try {
        await Promise.all([refreshProducts(), refreshAdminData()]);
      } catch (refreshError) {
        setProductError(refreshError instanceof Error ? `Produit enregistré, mais l’affichage n’a pas pu être actualisé : ${refreshError.message}` : 'Produit enregistré, mais l’affichage n’a pas pu être actualisé.');
      }
    } catch (requestError) {
      setProductError(requestError instanceof Error ? requestError.message : 'Impossible d’enregistrer le produit.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Supprimer « ${product.name} » du catalogue ?`)) return;
    setProductError('');
    try {
      await deleteProduct(product.id);
      try {
        await Promise.all([refreshProducts(), refreshAdminData()]);
      } catch (refreshError) {
        setProductError(refreshError instanceof Error ? `Produit supprimé, mais l’affichage n’a pas pu être actualisé : ${refreshError.message}` : 'Produit supprimé, mais l’affichage n’a pas pu être actualisé.');
      }
    } catch (requestError) {
      setProductError(requestError instanceof Error ? requestError.message : 'Impossible de supprimer le produit.');
    }
  };

  const handleOrderStatus = async (order: Order, status: OrderStatus) => {
    try {
      const updated = await updateOrderStatus(order.id, status);
      setOrders((current) => current.map((item) => item.id === updated.id ? updated : item));
      try {
        setSummary(await getAdminSummary());
      } catch {
        setError('Statut mis à jour, mais les indicateurs n’ont pas pu être actualisés.');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de modifier la commande.');
    }
  };

  const handleReportStatus = async (report: SupportReport, status: SupportReportStatus) => {
    try {
      const updated = await updateReportStatus(report.id, status);
      setReports((current) => current.map((item) => item.id === updated.id ? updated : item));
      try {
        setSummary(await getAdminSummary());
      } catch {
        setError('Signalement mis à jour, mais les indicateurs n’ont pas pu être actualisés.');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de modifier le signalement.');
    }
  };

  const lowStockProducts = products.filter((product) => product.stock <= 5);
  const visibleProducts = products.filter((product) =>
    (productCategory === 'All' || product.category === productCategory)
    && `${product.name} ${product.brand} ${product.specs}`.toLocaleLowerCase().includes(productQuery.toLocaleLowerCase()),
  );

  return <section className="container page admin-dashboard">
    <div className="dashboard-welcome admin-welcome">
      <div><span className="eyebrow">Espace DigitalTeam</span><h1>Tableau de bord</h1><p>Gérez le catalogue, les commandes et les signalements ChoosTek.</p></div>
      <a className="button secondary" href="#admin-products"><Boxes size={16} /> Gérer le catalogue</a>
    </div>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {loading ? <p>Chargement des données d’administration...</p> : <div className="admin-kpis admin-kpis-expanded">
      <div><span><Boxes size={17} /> Produits</span><strong>{summary?.products ?? 0}</strong></div>
      <div><span><Users size={17} /> Clients</span><strong>{summary?.customers ?? 0}</strong></div>
      <div><span><ClipboardList size={17} /> Commandes</span><strong>{summary?.orders ?? 0}</strong><small>{summary?.pendingOrders ?? 0} en attente</small></div>
      <div><span><PackageCheck size={17} /> Valeur des commandes</span><strong>{(summary?.orderValue ?? 0).toLocaleString('fr-FR')} DT</strong><small>Commandes non annulées, non encaissées</small></div>
      <div><span><AlertTriangle size={17} /> Stock faible</span><strong>{summary?.lowStockProducts ?? 0}</strong><small>5 unités ou moins</small></div>
      <div><span><MessageSquareWarning size={17} /> Signalements ouverts</span><strong>{summary?.openReports ?? 0}</strong><small>À traiter par DigitalTeam</small></div>
    </div>}

    <section className="admin-panel admin-section" id="admin-products">
      <div className="admin-section-heading"><div><span className="eyebrow">Catalogue informatique</span><h2>Gestion des produits</h2></div><a className="button small" href="#product-form"><Plus size={15} /> Ajouter un produit</a></div>
      {(productError || productsError) && <p className="auth-error" role="alert">{productError || productsError}</p>}
      <form ref={productFormRef} className="admin-product-form" id="product-form" onSubmit={handleProductSubmit}>
        <h3>{editingProductId ? `Modifier ${productForm.name}` : 'Nouveau produit'}</h3>
        <div className="admin-form-grid">
          <label>Identifiant<input value={productForm.productId} onChange={(event) => setProductForm({ ...productForm, productId: event.target.value })} required minLength={2} maxLength={100} disabled={Boolean(editingProductId)} pattern="[A-Za-z0-9-]+" /></label>
          <label>Nom<input value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} required maxLength={160} /></label>
          <label>Marque<input value={productForm.brand} onChange={(event) => setProductForm({ ...productForm, brand: event.target.value })} required maxLength={100} /></label>
          <label>Catégorie<select value={productForm.category} onChange={(event) => setProductForm({ ...productForm, category: event.target.value as Category })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <label>Prix (DT)<input type="number" min="0" step="1" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: Number(event.target.value) })} required /></label>
          <label>Stock<input type="number" min="0" step="1" value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: Number(event.target.value) })} required /></label>
          <label>Puissance (W)<input type="number" min="0" step="1" value={productForm.wattage ?? ''} onChange={(event) => setProductForm({ ...productForm, wattage: event.target.value ? Number(event.target.value) : undefined })} /></label>
          <label>Socket<input value={productForm.socket ?? ''} onChange={(event) => setProductForm({ ...productForm, socket: event.target.value })} maxLength={100} /></label>
          <label className="admin-form-wide">Image (URL)<input type="url" value={productForm.image} onChange={(event) => setProductForm({ ...productForm, image: event.target.value })} required maxLength={2000} /></label>
          <label className="admin-form-wide">Caractéristiques<textarea value={productForm.specs} onChange={(event) => setProductForm({ ...productForm, specs: event.target.value })} required maxLength={2000} rows={2} /></label>
        </div>
        <div className="admin-form-actions"><button className="button" disabled={savingProduct}><Save size={15} /> {savingProduct ? 'Enregistrement...' : editingProductId ? 'Enregistrer' : 'Créer le produit'}</button>{editingProductId && <button type="button" className="button secondary" onClick={resetProductForm}><X size={15} /> Annuler</button>}</div>
      </form>
      <div className="admin-table-tools">
        <input aria-label="Rechercher un produit" placeholder="Rechercher nom, marque ou spécifications..." value={productQuery} onChange={(event) => setProductQuery(event.target.value)} />
        <select aria-label="Filtrer par catégorie" value={productCategory} onChange={(event) => setProductCategory(event.target.value as Category | 'All')}><option value="All">Toutes les catégories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
      </div>
      <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr><th>Produit</th><th>Catégorie</th><th>Prix</th><th>Stock</th><th>Actions</th></tr></thead>
        <tbody>{visibleProducts.map((product) => <tr key={product.id}>
          <td><div className="admin-product-cell"><ProductImage src={product.image} alt="" /><span><b>{product.name}</b><small>{product.brand} · {product.id}</small></span></div></td>
          <td>{product.category}</td><td>{product.price.toLocaleString('fr-FR')} DT</td><td><span className={product.stock <= 5 ? 'stock out' : 'stock'}>{product.stock}</span></td>
          <td className="admin-row-actions"><button type="button" className="button secondary small" onClick={() => editProduct(product)}>Modifier</button><button type="button" className="button danger small" onClick={() => handleDeleteProduct(product)}>Supprimer</button></td>
        </tr>)}</tbody>
      </table>{visibleProducts.length === 0 && <p className="empty">Aucun produit ne correspond à ces filtres.</p>}</div>
      <div className="admin-low-stock"><h3><AlertTriangle size={16} /> Alertes stock</h3>{lowStockProducts.length ? lowStockProducts.map((product) => <span key={product.id}>{product.name} : {product.stock} en stock</span>) : <p>Aucune alerte de stock.</p>}</div>
    </section>

    <section className="admin-panel admin-section">
      <div className="admin-section-heading"><div><span className="eyebrow">Suivi des ventes</span><h2>Gestion des commandes</h2></div><span>{orders.length} commande(s)</span></div>
      <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr><th>Référence / date</th><th>Client</th><th>Livraison</th><th>Articles</th><th>Total</th><th>Téléphone</th><th>Statut</th></tr></thead>
        <tbody>{orders.map((order) => <tr key={order.id}>
          <td><b>{order.orderNumber}</b><small className="admin-cell-sub">{order.createdAt ? new Date(order.createdAt).toLocaleString('fr-FR') : '—'}</small></td>
          <td>{order.customer.firstName} {order.customer.lastName}<small className="admin-cell-sub">{order.customer.email}</small></td>
          <td>{order.delivery.address}<small className="admin-cell-sub">{order.delivery.city} {order.delivery.postalCode}</small></td>
          <td>{order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}</td>
          <td>{order.total.toLocaleString('fr-FR')} DT<small className="admin-cell-sub">Paiement à la livraison</small></td>
          <td>{order.customer.phoneNumber}</td>
          <td><select aria-label={`Statut de la commande ${order.orderNumber}`} value={order.status} onChange={(event) => handleOrderStatus(order, event.target.value as OrderStatus)} disabled={order.status === 'Delivered' || order.status === 'Cancelled'}>{orderStatuses.map((status) => <option key={status} value={status} disabled={status !== order.status && !canTransition(order.status, status)}>{orderStatusLabels[status]}</option>)}</select></td>
        </tr>)}</tbody>
      </table>{orders.length === 0 && <p className="empty">Aucune commande enregistrée.</p>}</div>
    </section>

    <section className="admin-panel admin-section">
      <div className="admin-section-heading"><div><span className="eyebrow">Assistance</span><h2>Signalements utilisateurs</h2></div><span>{reports.length} signalement(s)</span></div>
      <div className="admin-table-wrap"><table className="admin-table">
        <thead><tr><th>Date / catégorie</th><th>Utilisateur</th><th>Objet et description</th><th>Téléphone</th><th>Statut</th></tr></thead>
        <tbody>{reports.map((report) => <tr key={report.id}>
          <td>{report.createdAt ? new Date(report.createdAt).toLocaleString('fr-FR') : '—'}<small className="admin-cell-sub">{reportCategoryLabels[report.category]}</small></td>
          <td>{report.name}<small className="admin-cell-sub">{report.email || 'Visiteur'}</small></td>
          <td><b>{report.subject}</b><small className="admin-cell-sub">{report.description}</small></td>
          <td><a href={`tel:${report.phoneNumber}`}>{report.phoneNumber}</a></td>
          <td><select aria-label={`Statut du signalement ${report.subject}`} value={report.status} onChange={(event) => handleReportStatus(report, event.target.value as SupportReportStatus)}>{reportStatuses.map((status) => <option key={status} value={status}>{reportStatusLabels[status]}</option>)}</select></td>
        </tr>)}</tbody>
      </table>{reports.length === 0 && <p className="empty">Aucun signalement reçu.</p>}</div>
    </section>
  </section>;
}

function canTransition(current: OrderStatus, next: OrderStatus) {
  const allowed: Record<OrderStatus, OrderStatus[]> = {
    Pending: ['Confirmed', 'Cancelled'],
    Confirmed: ['Preparing', 'Cancelled'],
    Preparing: ['Shipped', 'Cancelled'],
    Shipped: ['Delivered'],
    Delivered: [],
    Cancelled: [],
  };
  return allowed[current].includes(next);
}
