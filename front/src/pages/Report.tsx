import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store/AppContext';
import { submitReport } from '../services/reportApi';
import { SupportReport } from '../types';

const categories: SupportReport['category'][] = ['Product', 'Order', 'Account', 'Other'];
const categoryLabels: Record<SupportReport['category'], string> = {
  Product: 'Produit',
  Order: 'Commande',
  Account: 'Compte',
  Other: 'Autre',
};

export function Report() {
  const { user, authLoading } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [category, setCategory] = useState<SupportReport['category']>('Other');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const accountName = user ? `${user.firstName} ${user.lastName}`.trim() : '';
  const contactName = user ? accountName : name;
  const contactEmail = user ? user.email : email;
  const contactPhone = user ? user.phoneNumber ?? '' : phoneNumber;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      await submitReport({ name: contactName, email: contactEmail, phoneNumber: contactPhone, category, subject, description });
      setMessage('Signalement transmis à DigitalTeam. L’équipe pourra vous contacter au numéro indiqué.');
      setSubject('');
      setDescription('');
      if (!user) {
        setName('');
        setEmail('');
        setPhoneNumber('');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Impossible d’envoyer le signalement.');
    } finally {
      setLoading(false);
    }
  };

  return <section className="container page report-page">
    <div className="report-card">
      <span className="eyebrow">Assistance ChoosTek</span>
      <h1>Signaler un problème</h1>
      <p>Décrivez la situation. DigitalTeam recevra votre signalement et pourra vous recontacter.</p>
      {authLoading ? <p>Vérification du compte...</p> : <form onSubmit={handleSubmit} className="report-form">
        {!user && <>
          <label>Nom complet<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} autoComplete="name" /></label>
          <label>Email (facultatif)<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} autoComplete="email" /></label>
        </>}
        <label>Numéro de téléphone
          <input
            type="tel"
            value={contactPhone}
            onChange={(event) => { if (!user) setPhoneNumber(event.target.value); }}
            readOnly={Boolean(user)}
            required
            minLength={6}
            maxLength={40}
            autoComplete="tel"
            aria-describedby="report-phone-help"
          />
        </label>
        <small id="report-phone-help">{user ? 'Prérempli depuis votre profil et non modifiable ici.' : 'Obligatoire afin que DigitalTeam puisse vous rappeler.'}</small>
        {user && !user.phoneNumber && <p className="auth-error" role="alert">Aucun numéro n’est enregistré dans votre profil. Contactez l’assistance pour pouvoir envoyer ce signalement.</p>}
        <label>Type de signalement<select value={category} onChange={(event) => setCategory(event.target.value as SupportReport['category'])}>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}</select></label>
        <label>Objet<input value={subject} onChange={(event) => setSubject(event.target.value)} required minLength={4} maxLength={160} /></label>
        <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} required minLength={10} maxLength={3000} rows={6} /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="auth-success" role="status">{message}</p>}
        <button className="button wide" disabled={loading || Boolean(user && !user.phoneNumber)}>{loading ? 'Envoi en cours...' : 'Envoyer le signalement'}</button>
      </form>}
      {!user && !authLoading && <p className="report-note">Déjà membre ? <Link to="/connexion">Connectez-vous</Link> pour préremplir vos coordonnées.</p>}
    </div>
  </section>;
}
