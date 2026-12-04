import { FormEvent, useState } from 'react'; import { Link, useLocation, useNavigate } from 'react-router-dom'; import { CheckCircle2, Cpu, Eye, EyeOff, Layers3, LockKeyhole, ShoppingCart } from 'lucide-react';
import { login, register, verifyLoginOtp, verifySignupOtp } from '../services/authApi';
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
  const [otpChallenge, setOtpChallenge] = useState<{ challengeId: string; email: string; purpose: 'login' | 'signup' } | null>(null);
  const [otpCode, setOtpCode] = useState('');

  const completeLogin = async () => {
    await refreshUser();
    const returnTo = (location.state as { returnTo?: unknown } | null)?.returnTo;
    navigate(typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/dashboard');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    try {
      if (otpChallenge) {
        const verify = otpChallenge.purpose === 'signup' ? verifySignupOtp : verifyLoginOtp;
        await verify({
          email: otpChallenge.email,
          challengeId: otpChallenge.challengeId,
          code: otpCode.trim(),
        });
        await completeLogin();
      } else if (isRegister) {
        const confirmPassword = String(form.get('confirmPassword') || '');
        if (password !== confirmPassword) {
          setError('Les mots de passe ne correspondent pas.');
          return;
        }
        const result = await register({
          email,
          password,
          confirmPassword,
          firstName: String(form.get('firstName') || '').trim(),
          lastName: String(form.get('lastName') || '').trim(),
          country: String(form.get('country') || '').trim(),
          phoneNumber: String(form.get('phoneNumber') || '').trim(),
        });
        const challengeId = result.data?.challengeId;
        if (!result.data?.requiresOtp || !challengeId) {
          throw new Error('Le code de vérification n’a pas pu être demandé.');
        }
        setOtpCode('');
        setOtpChallenge({ email, challengeId, purpose: 'signup' });
      } else {
        const result = await login({ email, password });
        const challengeId = result.data?.challengeId;
        if (!result.data?.requiresOtp || !challengeId) {
          throw new Error('Le code de vérification n’a pas pu être demandé.');
        }
        setOtpCode('');
        setOtpChallenge({ email, challengeId, purpose: 'login' });
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de contacter le serveur.');
    } finally {
      setLoading(false);
    }
  };

  return <section className="auth-page">
    <div className="auth-container">
      <header className="auth-intro">
        <span className="auth-kicker"><i /> Plateforme MERH <b>•</b> Espace membre</span>
        <h1>{isRegister ? 'Créez votre compte' : 'Connexion à votre compte'}<br /><span>ChoosTek</span></h1>
        <p>{isRegister ? 'Créez votre espace pour retrouver votre panier et utiliser les outils ChoosTek.' : 'Accédez à vos configurations PC, votre panier et votre espace membre.'}</p>
      </header>

      <div className="auth-card">
        <div className="auth-notice">
          <span className="auth-notice-icon"><LockKeyhole size={16} /></span>
          <div><strong>{otpChallenge ? 'Vérifiez votre adresse email' : 'Bienvenue chez ChoosTek'}</strong><span>{otpChallenge ? 'Saisissez le code à six chiffres que nous venons de vous envoyer.' : isRegister ? 'Quelques informations suffisent pour créer votre espace membre.' : 'Connectez-vous pour accéder aux services de la plateforme.'}</span></div>
        </div>

        <form onSubmit={submit}>
          {otpChallenge ? <>
            <p className="auth-otp-message">Code envoyé à <strong>{otpChallenge.email}</strong>. Il expire dans 10 minutes.</p>
            <label className="auth-field auth-otp-field">
              <span>Code de vérification</span>
              <input key="otp-code" id="auth-otp-code" name="otpCode" required type="text" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" minLength={6} maxLength={6} placeholder="••••••" value={otpCode} onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
            </label>
            <button type="button" className="button secondary wide" onClick={() => { setOtpChallenge(null); setOtpCode(''); }}>Retour</button>
          </> : <>
            {isRegister && <div className="auth-form-row">
              <label className="auth-field"><span>Prénom</span><input name="firstName" required autoComplete="given-name" placeholder="Votre prénom" /></label>
              <label className="auth-field"><span>Nom</span><input name="lastName" required autoComplete="family-name" placeholder="Votre nom" /></label>
            </div>}

            <label className="auth-field">
              <span className="auth-label-row"><span>Adresse email</span><small>Votre adresse de compte</small></span>
              <input key="auth-email" name="email" required type="email" autoComplete="email" placeholder="vous@exemple.tn" />
            </label>

            {isRegister && <div className="auth-form-row">
              <label className="auth-field"><span>Pays</span><input name="country" required autoComplete="country-name" placeholder="Votre pays" /></label>
              <label className="auth-field"><span>Numéro de téléphone</span><input name="phoneNumber" required type="tel" autoComplete="tel" placeholder="+216 ..." /></label>
            </div>}

            <div className="auth-field">
              <div className="auth-label-row"><label htmlFor="auth-password">Mot de passe</label>{!isRegister && <Link className="form-link" to="/mot-de-passe-oublie">Mot de passe oublié ?</Link>}</div>
              <span className="password-input"><input id="auth-password" name="password" required minLength={6} type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder="••••••••" /><button className="password-toggle" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
            </div>

            {isRegister && <div className="auth-field">
              <label htmlFor="auth-confirm-password">Confirmer le mot de passe</label>
              <span className="password-input"><input id="auth-confirm-password" name="confirmPassword" required minLength={6} type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="••••••••" /><button className="password-toggle" type="button" onClick={() => setShowConfirmPassword((shown) => !shown)} aria-label={showConfirmPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
            </div>}
          </>}

          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="button wide auth-submit" disabled={loading} type="submit">{loading ? 'Traitement...' : otpChallenge ? 'Vérifier le code' : isRegister ? 'Créer mon compte' : 'Se connecter'}</button>
        </form>

        {!otpChallenge && <div className="auth-switch">
          <span>{isRegister ? 'DÉJÀ MEMBRE ?' : 'NOUVEAU CHEZ CHOOSTEK'}</span>
          <p>{isRegister ? 'Vous avez déjà un compte ?' : 'Pas encore de compte ?'}</p>
          <Link to={isRegister ? '/connexion' : '/inscription'} state={location.state}>{isRegister ? 'Se connecter' : 'Créer un compte gratuitement'}</Link>
        </div>}
      </div>

      <div className="auth-trust"><span><CheckCircle2 size={14} /> Votre espace membre ChoosTek</span><span><LockKeyhole size={14} /> Vos informations restent privées</span></div>
      <div className="auth-feature-grid">
        <div><Cpu size={17} /><strong>Configuration PC</strong><span>Composez votre sélection</span></div>
        <div><ShoppingCart size={17} /><strong>Panier persistant</strong><span>Retrouvez vos composants</span></div>
        <div><Layers3 size={17} /><strong>Catalogue complet</strong><span>Explorez les catégories</span></div>
      </div>
    </div>
  </section>;
}
