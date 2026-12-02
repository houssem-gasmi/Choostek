import { Link } from 'react-router-dom';

export function BrandLogo() {
  return <Link to="/" className="logo" aria-label="ChoosTek — accueil">
    <img src="/choostek-wordmark.webp" alt="ChoosTek" />
  </Link>;
}
