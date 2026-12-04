import { useState } from 'react';

const fallbackImage = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" rx="8" fill="#eef3fa"/><rect x="45" y="30" width="70" height="52" rx="5" fill="none" stroke="#9baac0" stroke-width="5"/><path d="M32 96h96" stroke="#9baac0" stroke-width="5" stroke-linecap="round"/><circle cx="80" cy="56" r="10" fill="#9baac0"/></svg>',
)}`;

export function ProductImage({ src, alt }: { src: string; alt: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  return <img
    src={failedSource === src ? fallbackImage : src}
    alt={alt}
    onError={() => setFailedSource(src)}
  />;
}
