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

  return <section className="auth-page"><div className="auth-card"><div className="auth-brand">Choos<span>Tek</span></div><Link className="back" to="/connexion"><ArrowLeft size={15} /> Retour à la connexion</Link><span className="eyebrow">{token ? 'Nouveau mot de passe' : 'Récupération du compte'}</span><h1>{token ? 'Réinitialisez votre mot de passe.' : 'Mot de passe oublié ?'}</h1><p>{token ? 'Choisissez un nouveau mot de passe sécurisé.' : 'Saisissez votre email et nous vous enverrons un lien de réinitialisation.'}</p><form onSubmit={submit}>{token ? <><label>Nouveau mot de passe<input name="password" required minLength={6} type="password" placeholder="••••••••" /></label><label>Confirmer le mot de passe<input name="confirmPassword" required minLength={6} type="password" placeholder="••••••••" /></label></> : <label>Adresse email<input name="email" required type="email" placeholder="vous@exemple.tn" /></label>}{error && <div className="auth-error" role="alert">{error}</div>}{message && <div className="auth-success" role="status"><CheckCircle2 size={15} /> {message}</div>}<button className="button wide" disabled={loading} type="submit">{loading ? 'Traitement...' : token ? 'Modifier le mot de passe' : 'Envoyer le lien'}</button></form><small className="secure"><LockKeyhole size={13} /> Vos données sont protégées</small></div><div className="auth-aside"><CheckCircle2 size={22} /><h2>Récupérez votre accès.</h2><p>Le système ChoosTek protège votre compte avec un lien temporaire envoyé par email.</p></div></section>;
}
