import { Link, NavLink, Outlet } from 'react-router-dom';
import { UserRound, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { BrandLogo } from './BrandLogo';

// Shared shell for navigation, responsive menu, cart badge, and footer.
export function Layout() {
  const { cart, user, authLoading, authError: sessionError, retrySession, signOut } = useApp(); const [open, setOpen] = useState(false); const [logoutError, setLogoutError] = useState('');
  const handleSignOut = async () => {
    setLogoutError('');
    try {
      await signOut();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Impossible de fermer la session.');
    }
  };
  const links = [
    ['Accueil', '/'],
    ['Catalogue', '/catalogue'],
    ['PC Builder', '/pc-builder'],
    ['Mes configurations', '/dashboard'],
    ['Signalement', '/signalement'],
    ...(user?.role === 'DigitalTeam' ? [['Administration', '/admin']] : []),
  ];
  return <>
    <header className="topbar">
      <div className="container nav">
        <BrandLogo />
        <nav className={open ? 'nav-links mobile-open' : 'nav-links'}>
          {links.map(([label, to]) => <NavLink key={to} to={to} onClick={() => setOpen(false)}>{label}</NavLink>)}
          <NavLink to="/panier" onClick={() => setOpen(false)}>Panier <b className="count">{cart.reduce((count, line) => count + line.quantity, 0)}</b></NavLink>
        </nav>
        <div className="nav-actions">
          {!authLoading && (user ? <button className="login button secondary small" onClick={handleSignOut}>Déconnexion</button> : <><Link to="/connexion" className="login">Connexion</Link><Link to="/inscription" className="button small">Inscription</Link></>)}
          <Link to="/dashboard" className="avatar"><UserRound size={16} /></Link>
          <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
    {sessionError && <p className="auth-error" role="alert">{sessionError} <button type="button" disabled={authLoading} onClick={() => void retrySession()}>Réessayer</button></p>}
    {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
    <main><Outlet /></main>
    <footer>
      <div className="container footer-grid">
        <div><BrandLogo /><p>La plateforme tunisienne pour concevoir, vérifier et commander votre PC idéal.</p><code>React • Express • Mongo • Node</code></div>
        <div><h4>À propos</h4><span>Catalogue et composants PC</span><span>Outils de configuration</span><span>Projet universitaire</span></div>
        <div><h4>Liens rapides</h4><Link to="/catalogue">Catalogue composants</Link><Link to="/pc-builder">PC Builder</Link><Link to="/dashboard">Mes configurations</Link><Link to="/signalement">Signaler un problème</Link></div>
        <div><h4>Contact en Tunisie</h4><a href="mailto:contact@choostek.tn">contact@choostek.tn</a><span>Tunis / Ariana, Tunisie</span><span>Devise des prix : DT</span></div>
      </div>
      <div className="container footer-bottom">© 2025 ChoosTek Tunisie <span>Projet universitaire • Devise : DT</span></div>
    </footer>
  </>;
}
