import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, LockKeyhole } from 'lucide-react';
import { requestPasswordReset, resetPassword } from '../services/authApi';

// This page supports both password flows: request a link and consume its reset token.
export function ForgotPassword() {
  const [params] = useSearchParams();
  const token = params.get('resetToken');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      if (token) {
        await resetPassword(token, String(form.get('password')), String(form.get('confirmPassword')));
        setMessage('Mot de passe modifié avec succès. Vous pouvez vous connecter.');
      } else {
        await requestPasswordReset(String(form.get('email')));
        setMessage('Le lien de réinitialisation a été envoyé à votre adresse email.');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  return <section className="auth-page">
    <div className="auth-container">
      <header className="auth-intro">
        <span className="auth-kicker"><i /> Plateforme MERH <b>•</b> Espace membre</span>
        <h1>{token ? 'Choisissez un nouveau' : 'Récupérez votre'}<br /><span>mot de passe</span></h1>
        <p>{token ? 'Définissez un nouveau mot de passe pour votre compte ChoosTek.' : 'Saisissez l’adresse email associée à votre compte pour recevoir un lien de réinitialisation.'}</p>
      </header>

      <div className="auth-card">
        <div className="auth-notice">
          <span className="auth-notice-icon"><LockKeyhole size={16} /></span>
          <div><strong>{token ? 'Nouveau mot de passe' : 'Récupération du compte'}</strong><span>Le formulaire sécurisé vous aidera à retrouver l’accès à votre compte.</span></div>
        </div>

        <form onSubmit={submit}>
          {token ? <>
            <label className="auth-field"><span>Nouveau mot de passe</span><input name="password" required minLength={6} type="password" autoComplete="new-password" placeholder="••••••••" /></label>
            <label className="auth-field"><span>Confirmer le mot de passe</span><input name="confirmPassword" required minLength={6} type="password" autoComplete="new-password" placeholder="••••••••" /></label>
          </> : <label className="auth-field"><span>Adresse email</span><input name="email" required type="email" autoComplete="email" placeholder="vous@exemple.tn" /></label>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          {message && <div className="auth-success" role="status"><CheckCircle2 size={15} /> {message}</div>}
          <button className="button wide auth-submit" disabled={loading} type="submit">{loading ? 'Traitement...' : token ? 'Modifier le mot de passe' : 'Envoyer le lien'}</button>
        </form>

        <div className="auth-switch">
          <span>RETOUR À VOTRE ESPACE</span>
          <Link to="/connexion"><ArrowLeft size={14} /> Retour à la connexion</Link>
        </div>
      </div>
      <div className="auth-trust"><span><LockKeyhole size={14} /> Récupération de compte</span><span><CheckCircle2 size={14} /> Assistance ChoosTek</span></div>
    </div>
  </section>;
}
