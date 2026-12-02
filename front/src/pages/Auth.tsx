import { FormEvent, useState } from 'react'; import { Link, useLocation, useNavigate } from 'react-router-dom'; import { CheckCircle2, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { login, register } from '../services/authApi';
import { useApp } from '../store/AppContext';

// Authentication is delegated to the ChoosTek API; the frontend only manages form state and feedback.
export function Auth({ register: isRegister = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshUser } = useApp();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    try {
      if (isRegister) {
        const confirmPassword = String(form.get('confirmPassword') || '');
        if (password !== confirmPassword) {
          setError('Les mots de passe ne correspondent pas.');
          return;
        }
        await register({
          email,
          password,
          confirmPassword,
          firstName: String(form.get('firstName') || '').trim(),
          lastName: String(form.get('lastName') || '').trim(),
          country: String(form.get('country') || '').trim(),
          phoneNumber: String(form.get('phoneNumber') || '').trim(),
        });
      } else {
        await login({ email, password });
      }
      await refreshUser();
      const returnTo = (location.state as { returnTo?: unknown } | null)?.returnTo;
      navigate(typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/dashboard');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de contacter le serveur.');
    } finally {
      setLoading(false);
    }
  };

  return <section className="auth-page"><div className="auth-card"><div className="auth-brand">Choos<span>Tek</span></div><span className="eyebrow">{isRegister ? 'Créer un compte' : 'Bon retour'}</span><h1>{isRegister ? 'Commencez votre build.' : 'Connectez-vous.'}</h1><p>{isRegister ? 'Sauvegardez vos configurations et suivez vos commandes.' : 'Accédez à vos configurations et à votre historique.'}</p><form onSubmit={submit}>{isRegister && <><label>Prénom<input name="firstName" required autoComplete="given-name" placeholder="Votre prénom" /></label><label>Nom<input name="lastName" required autoComplete="family-name" placeholder="Votre nom" /></label></>}<label>Adresse email<input name="email" required type="email" autoComplete="email" placeholder="vous@exemple.tn" /></label>{isRegister && <><label>Pays<input name="country" required autoComplete="country-name" placeholder="Tunisie" /></label><label>Numéro de téléphone<input name="phoneNumber" required type="tel" autoComplete="tel" placeholder="+216 ..." /></label></>}<label>Mot de passe<span className="password-input"><input name="password" required minLength={6} type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder="••••••••" /><button className="password-toggle" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>{isRegister && <label>Confirmer le mot de passe<span className="password-input"><input name="confirmPassword" required minLength={6} type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="••••••••" /><button className="password-toggle" type="button" onClick={() => setShowConfirmPassword((shown) => !shown)} aria-label={showConfirmPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>}{!isRegister && <Link className="form-link" to="/mot-de-passe-oublie">Mot de passe oublié ?</Link>}{error && <div className="auth-error" role="alert">{error}</div>}<button className="button wide" disabled={loading} type="submit">{loading ? 'Connexion...' : isRegister ? 'Créer mon compte' : 'Se connecter'}</button></form><div className="auth-footer">{isRegister ? 'Déjà membre ?' : 'Pas encore de compte ?'} <Link to={isRegister ? '/connexion' : '/inscription'} state={location.state}>{isRegister ? 'Se connecter' : 'Créer un compte'}</Link></div><small className="secure"><LockKeyhole size={13} /> Vos données sont protégées</small></div><div className="auth-aside"><CheckCircle2 size={22} /><h2>Configurez avec confiance.</h2><p>Chaque pièce est vérifiée pour fonctionner ensemble, avant votre commande.</p></div></section>;
}
