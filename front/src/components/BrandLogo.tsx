import { Link } from 'react-router-dom';

// Reusable brand mark that always links back to the home page.
export function BrandLogo({ src = '/ChoosTek%20Circuit%20Logo%20Header.png' }: { src?: string }) {
  return <Link to="/" className="logo" aria-label="ChoosTek — accueil">
    <img src={src} alt="ChoosTek" />
  </Link>;
}
