import { Link } from 'react-router-dom';

// Reusable brand mark that always links back to the home page.
export function BrandLogo() {
  return <Link to="/" className="logo" aria-label="ChoosTek — accueil">
    <img src="/choostek-wordmark.webp" alt="ChoosTek" />
  </Link>;
}
