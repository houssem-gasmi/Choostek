import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronDown, Cpu, RotateCcw, ShoppingCart, Sparkles } from 'lucide-react';
import { Category } from '../types';
import { useApp } from '../store/AppContext';
import { analyzePcConfiguration, PcAnalysis, PcProfile } from '../services/aiApi';

const slots: Category[] = ['CPU', 'Carte mère', 'GPU', 'RAM', 'Stockage', 'Alimentation', 'Boîtier'];

type ProfileForm = {
  usage: string;
  priorities: string;
  budget: string;
};

type AnalysisState = 'idle' | 'loading' | 'ready' | 'error';

export function Builder() {
  const { build, products, productsLoading, productsError, user, authLoading, selectComponent, clearBuild, addToCart } = useApp();
  const [open, setOpen] = useState<Category | null>('CPU');
  const [addedMessage, setAddedMessage] = useState('');
  const [profileReady, setProfileReady] = useState(false);
  const [profile, setProfile] = useState<ProfileForm>({ usage: '', priorities: '', budget: '' });
  const [analysis, setAnalysis] = useState<PcAnalysis | null>(null);
  const [analysisState, setAnalysisState] = useState<AnalysisState>('idle');
  const [analysisError, setAnalysisError] = useState('');

  const selectedProducts = Object.values(build).filter((product) => product && product.stock > 0);
  const complete = slots.every((slot) => Boolean(build[slot]));
  const total = selectedProducts.reduce((sum, product) => sum + product.price, 0);
  const knownWattage = selectedProducts.reduce((sum, product) => sum + (product.wattage ?? 0), 0);
  const componentIds = useMemo(() => selectedProducts.map((product) => product.id), [build]);
  const hasProfile = Boolean(profile.usage.trim() || profile.priorities.trim() || profile.budget);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setProfileReady(false);
      setAnalysis(null);
      setAnalysisState('idle');
      return;
    }

    setProfile({
      usage: user.pcUsage ?? '',
      priorities: user.pcPriorities ?? '',
      budget: user.pcBudget === null || user.pcBudget === undefined ? '' : String(user.pcBudget),
    });
    setProfileReady(true);
  }, [authLoading, user?.email, user?.pcUsage, user?.pcPriorities, user?.pcBudget]);

  useEffect(() => {
    if (authLoading || !user || !profileReady || productsLoading || productsError || (!componentIds.length && !hasProfile)) {
      setAnalysis(null);
      setAnalysisState('idle');
      return;
    }

    const controller = new AbortController();
    const requestProfile: PcProfile = {
      usage: profile.usage.trim(),
      priorities: profile.priorities.trim(),
      budget: profile.budget === '' ? null : Number(profile.budget),
    };

    setAnalysis(null);
    setAnalysisError('');
    setAnalysisState('loading');

    const debounce = setTimeout(() => {
      analyzePcConfiguration(componentIds, requestProfile, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          setAnalysis(result);
          setAnalysisState('ready');
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setAnalysisError(error instanceof Error ? error.message : 'Qwen n’a pas pu analyser cette configuration.');
          setAnalysisState('error');
        });
    }, 750);

    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [authLoading, user?.email, profileReady, profile.usage, profile.priorities, profile.budget, productsLoading, productsError, componentIds, hasProfile]);

  const updateProfile = (field: keyof ProfileForm, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const addBuild = () => {
    selectedProducts.forEach((product) => addToCart(product));
    setAddedMessage(`${selectedProducts.length} composant(s) ajouté(s) au panier.`);
  };

  return <section className="container page builder-page">
    <div className="builder-heading">
      <div><span className="eyebrow">Assistant de configuration</span><h1>Construisez votre PC.</h1><p>Sélectionnez vos composants et recevez une analyse personnalisée de Qwen.</p></div>
      <button className="button secondary" onClick={() => { clearBuild(); setAddedMessage(''); }}><RotateCcw size={16} /> Réinitialiser</button>
    </div>
    <div className="builder-layout">
      <div className="builder-slots">
        {slots.map((slot, index) => {
          const options = products.filter((product) => product.category === slot);
          return <div className={open === slot ? 'builder-slot expanded' : 'builder-slot'} key={slot}>
            <button className="slot-header" onClick={() => setOpen(open === slot ? null : slot)}>
              <span className="slot-number">{String(index + 1).padStart(2, '0')}</span>
              <span className="slot-title"><b>{slot}</b><small>{build[slot]?.name ?? 'Sélectionnez un composant'}</small></span>
              {build[slot] ? <CheckCircle2 className="valid" size={19} /> : <ChevronDown size={19} />}
            </button>
            {open === slot && <div className="slot-options">
              {productsLoading ? <p>Chargement des produits...</p>
                : productsError ? <p role="alert">{productsError}</p>
                  : options.length ? options.map((product) => <button
                    className={build[slot]?.id === product.id ? 'component-option selected' : 'component-option'}
                    key={product.id}
                    disabled={product.stock === 0}
                    onClick={() => { setAddedMessage(''); selectComponent(product); setOpen(index < slots.length - 1 ? slots[index + 1] : null); }}
                  >
                    <img src={product.image} alt="" />
                    <span><b>{product.name}</b><small>{product.specs}</small></span>
                    <strong>{product.price.toLocaleString('fr-FR')} DT</strong>
                  </button>)
                    : <p>Aucun composant disponible pour cette catégorie.</p>}
            </div>}
          </div>;
        })}
      </div>

      <aside className="build-summary">
        <div className="summary-label">Récapitulatif</div>
        <div className="summary-visual"><Cpu size={27} /><span>{complete ? 'Configuration complète' : `${Object.keys(build).length} / ${slots.length} composants`}</span></div>
        <div className="summary-stats">
          <div><span>Puissance renseignée</span><b>{knownWattage} W</b></div>
          <div><span>Total estimé</span><b>{total.toLocaleString('fr-FR')} DT</b></div>
        </div>

        <section className="ai-advisor auto">
          <div className="ai-header"><div className="ai-icon"><Sparkles size={16} /></div><div><b>Votre profil PC</b><small>Ces détails sont enregistrés avec votre compte.</small></div></div>
          {authLoading ? <p>Vérification de la session...</p> : user ? <div className="pc-profile-form">
            <label>Utilisations prévues<textarea maxLength={2000} value={profile.usage} onChange={(event) => updateProfile('usage', event.target.value)} placeholder="Décrivez librement ce que vous voulez faire avec ce PC." /></label>
            <label>Vos priorités<textarea maxLength={2000} value={profile.priorities} onChange={(event) => updateProfile('priorities', event.target.value)} placeholder="Décrivez ce qui compte le plus pour vous." /></label>
            <label>Budget maximal (DT)<input type="number" min="0" max="1000000000" step="1" value={profile.budget} onChange={(event) => updateProfile('budget', event.target.value)} placeholder="Optionnel" /></label>
          </div> : <p><Link to="/connexion" state={{ returnTo: '/pc-builder' }}>Connectez-vous</Link> pour enregistrer vos besoins et obtenir une analyse Qwen personnalisée.</p>}
        </section>

        <section className={`ai-advisor auto ${analysisState}`} aria-live="polite">
          <div className="ai-header"><div className="ai-icon"><Sparkles size={16} /></div><div><b>Analyse Qwen</b><small>{analysisState === 'loading' ? 'Analyse de votre profil et des composants…' : analysisState === 'ready' ? 'Analyse générée par Qwen' : analysisState === 'error' ? 'L’analyse n’a pas abouti' : 'L’analyse démarre quand un profil ou des composants sont fournis.'}</small></div></div>
          {analysisState === 'loading' && <p>Qwen analyse votre configuration et vos priorités.</p>}
          {analysisState === 'error' && <p className="auth-error" role="alert">{analysisError}</p>}
          {analysis && <>
            <p>{analysis.summary}</p>
            {analysis.strengths.length > 0 && <div><b>Points forts</b>{analysis.strengths.map((item, index) => <p className="ai-line good" key={`${index}-${item}`}>{item}</p>)}</div>}
            {analysis.concerns.length > 0 && <div><b>Points à examiner</b>{analysis.concerns.map((item, index) => <p className="ai-line tip" key={`${index}-${item}`}><AlertTriangle size={14} /> {item}</p>)}</div>}
            {analysis.recommendations.length > 0 && <div><b>Recommandations</b>{analysis.recommendations.map((item, index) => <p className="ai-line performance" key={`${index}-${item}`}>{item}</p>)}</div>}
          </>}
        </section>

        <button className="button wide" disabled={selectedProducts.length === 0 || productsLoading || Boolean(productsError)} onClick={addBuild}><ShoppingCart size={17} /> Ajouter les composants sélectionnés</button>
        {addedMessage && <p role="status">{addedMessage}</p>}
      </aside>
    </div>
  </section>;
}
