import { useEffect } from 'react';

interface PageSeoProps {
  title: string;
  description: string;
  canonicalPath: string;
  ogTitle?: string;
}

function upsertMeta(attrName: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attrName}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function PageSeo({ title, description, canonicalPath, ogTitle }: PageSeoProps) {
  useEffect(() => {
    document.title = title;
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://atozagro.com';
    const canonicalUrl = `${origin}${canonicalPath}`;

    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', ogTitle || title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);

    let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);
  }, [title, description, canonicalPath, ogTitle]);

  return null;
}
