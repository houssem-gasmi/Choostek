import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BriefcaseBusiness, Check, CheckCircle2, ChevronDown, Cpu, RotateCcw, ShoppingCart, SlidersHorizontal, Sparkles, Wallet } from 'lucide-react';
import { Category } from '../types';
import { useApp } from '../store/AppContext';
import { analyzePcConfiguration, PcAnalysis, PcProfile } from '../services/aiApi';
import { ProductImage } from '../components/ProductImage';

const slots: Category[] = ['CPU', 'Carte mère', 'GPU', 'RAM', 'Stockage', 'Alimentation', 'Boîtier'];
const usageOptions = [
  'Gaming',
  'Développement',
  'Bureautique',
  'Montage vidéo',
  'Design graphique',
  'Modélisation 3D',
  'Intelligence artificielle',
  'Streaming',
  'Usage polyvalent',
];
const priorityOptions = [
  'Meilleures performances',
  'Meilleur rapport qualité/prix',
  'Budget économique',
  'Évolutivité',
  'Faible consommation énergétique',
  'Silencieux',
];

function getSelectedPriorities(value: string) {
  const savedPriorities = value.split(' | ');
  return priorityOptions.filter((priority) => savedPriorities.includes(priority));
}

type ProfileForm = {
  usage: string;
  priorities: string;
  budget: string;
};

type AnalysisState = 'idle' | 'loading' | 'ready' | 'error';

// Compose a category-based build, persist profile choices, and display the Gemini analysis.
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
  const selectedPriorities = useMemo(() => getSelectedPriorities(profile.priorities), [profile.priorities]);
  const budgetNumber = profile.budget === '' ? null : Number(profile.budget);
  const budgetIsInvalid = budgetNumber !== null
    && (!Number.isFinite(budgetNumber) || !Number.isInteger(budgetNumber) || budgetNumber < 0 || budgetNumber > 1_000_000_000);
  const hasLegacyUsage = Boolean(profile.usage.trim() && !usageOptions.includes(profile.usage));
  const hasLegacyPriorities = Boolean(profile.priorities.trim() && selectedPriorities.length === 0);
  const hasProfile = Boolean(profile.usage.trim() || profile.priorities.trim() || profile.budget);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setProfileReady(false);
      setAnalysis(null);
      setAnalysisState('idle');
      return;
    }

    // Restore saved profile values when the signed-in account becomes available.
    setProfile({
      usage: user.pcUsage ?? '',
      priorities: user.pcPriorities ?? '',
      budget: user.pcBudget === null || user.pcBudget === undefined ? '' : String(user.pcBudget),
    });
    setProfileReady(true);
  }, [authLoading, user?.email, user?.pcUsage, user?.pcPriorities, user?.pcBudget]);

  useEffect(() => {
    if (budgetIsInvalid) {
      setAnalysis(null);
      setAnalysisState('idle');
      return;
    }

    if (authLoading || !user || !profileReady || productsLoading || productsError || (!componentIds.length && !hasProfile)) {
      setAnalysis(null);
      setAnalysisState('idle');
      return;
    }

    // Cancel stale analyses when the profile or selected components change.
    const controller = new AbortController();
    const requestProfile: PcProfile = {
      usage: profile.usage.trim(),
      priorities: profile.priorities.trim(),
      budget: budgetNumber,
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
          setAnalysisError(error instanceof Error ? error.message : 'Gemini n’a pas pu analyser cette configuration.');
          setAnalysisState('error');
        });
    }, 750);

    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [authLoading, user?.email, profileReady, profile.usage, profile.priorities, profile.budget, productsLoading, productsError, componentIds, hasProfile, budgetIsInvalid]);

  const updateProfile = (field: keyof ProfileForm, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const togglePriority = (priority: string) => {
    const currentPriorities = getSelectedPriorities(profile.priorities);
    const nextPriorities = currentPriorities.includes(priority)
      ? currentPriorities.filter((item) => item !== priority)
      : priorityOptions.filter((item) => currentPriorities.includes(item) || item === priority);
    // Store multiple choices in the existing string field to keep the API contract unchanged.
    updateProfile('priorities', nextPriorities.join(' | '));
  };

  const addBuild = () => {
    selectedProducts.forEach((product) => addToCart(product));
    setAddedMessage(`${selectedProducts.length} composant(s) ajouté(s) au panier.`);
  };

  return <section className="container page builder-page">
    <div className="builder-heading">
      <div><span className="eyebrow">Assistant de configuration</span><h1>Construisez votre PC.</h1><p>Sélectionnez vos composants et recevez une analyse personnalisée de Gemini.</p></div>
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
                    <ProductImage src={product.image} alt="" />
                    <span><b>{product.name}</b><small>{product.specs}</small></span>
                    <strong>{product.price.toLocaleString('fr-FR')} DT{product.isDemo ? '*' : ''}</strong>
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
        {selectedProducts.some((product) => product.isDemo) && <small className="demo-product-note">* Prix et stocks indicatifs; photos illustratives.</small>}

        <section className="ai-advisor auto">
          <div className="ai-header"><div className="ai-icon"><Sparkles size={16} /></div><div><b>Votre profil PC</b><small>Ces détails sont enregistrés avec votre compte.</small></div></div>
          {authLoading ? <p>Vérification de la session...</p> : user ? <div className="pc-profile-form">
            <label className="pc-profile-field" htmlFor="pc-usage">
              <span className="pc-profile-label"><BriefcaseBusiness size={16} aria-hidden="true" /> Utilisation prévue</span>
              <span className="pc-profile-select-wrap">
                <select
                  id="pc-usage"
                  className="pc-profile-select"
                  value={usageOptions.includes(profile.usage) ? profile.usage : ''}
                  onChange={(event) => updateProfile('usage', event.target.value)}
                >
                  <option value="">Choisir une utilisation</option>
                  {usageOptions.map((usage) => <option key={usage} value={usage}>{usage}</option>)}
                </select>
                <ChevronDown className="pc-profile-select-icon" size={16} aria-hidden="true" />
              </span>
              {hasLegacyUsage && <small className="pc-profile-legacy">Votre ancienne préférence reste utilisée jusqu’à ce que vous choisissiez une option.</small>}
            </label>

            <fieldset className="pc-profile-priorities">
              <legend className="pc-profile-label"><SlidersHorizontal size={16} aria-hidden="true" /> Vos priorités</legend>
              <div className="pc-priority-grid">
                {priorityOptions.map((priority) => {
                  const selected = selectedPriorities.includes(priority);
                  return <label className={selected ? 'pc-priority-option selected' : 'pc-priority-option'} key={priority}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => togglePriority(priority)}
                    />
                    <span className="pc-priority-check" aria-hidden="true">{selected && <Check size={12} />}</span>
                    <span className="pc-priority-text">{priority}</span>
                  </label>;
                })}
              </div>
              <small className="pc-profile-helper">Choisissez une ou plusieurs priorités.</small>
              {hasLegacyPriorities && <small className="pc-profile-legacy">Votre ancienne préférence reste utilisée jusqu’à votre première sélection.</small>}
            </fieldset>

            <label className="pc-profile-field" htmlFor="pc-budget">
              <span className="pc-profile-label"><Wallet size={16} aria-hidden="true" /> Budget maximal</span>
              <span className="pc-profile-budget-wrap">
                <input
                  id="pc-budget"
                  type="number"
                  min="0"
                  max="1000000000"
                  step="1"
                  inputMode="numeric"
                  value={profile.budget}
                  onChange={(event) => updateProfile('budget', event.target.value)}
                  placeholder="Optionnel"
                  aria-invalid={budgetIsInvalid}
                  aria-describedby={budgetIsInvalid ? 'pc-budget-error' : 'pc-budget-help'}
                />
                <span className="pc-profile-currency">DT</span>
              </span>
              {budgetIsInvalid
                ? <small id="pc-budget-error" className="pc-profile-error">Saisissez un montant entier entre 0 et 1 000 000 000 DT.</small>
                : <small id="pc-budget-help" className="pc-profile-helper">Laissez vide si vous n’avez pas de limite.</small>}
            </label>
          </div> : <p><Link to="/connexion" state={{ returnTo: '/pc-builder' }}>Connectez-vous</Link> pour enregistrer vos besoins et obtenir une analyse Gemini personnalisée.</p>}
        </section>

        <section className={`ai-advisor auto ${analysisState}`} aria-live="polite">
          <div className="ai-header"><div className="ai-icon"><Sparkles size={16} /></div><div><b>Analyse Gemini</b><small>{analysisState === 'loading' ? 'Analyse de votre profil et des composants…' : analysisState === 'ready' ? 'Analyse générée par Gemini' : analysisState === 'error' ? 'L’analyse n’a pas abouti' : 'L’analyse démarre quand un profil ou des composants sont fournis.'}</small></div></div>
          {analysisState === 'loading' && <p>Gemini analyse votre configuration et vos priorités.</p>}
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
