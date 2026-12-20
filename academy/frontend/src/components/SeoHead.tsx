import React, { useEffect } from 'react';

const SITE_URL = 'https://academy.extremesolutions.com.ng';
const DEFAULT_OG_IMAGE = `${SITE_URL}/images/share-banner-v5.jpg`;

export interface SeoHeadProps {
  title: string;
  ogTitle?: string;
  description: string;
  ogDescription?: string;
  path: string;
  noindex?: boolean;
  ogImage?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function upsertMeta(attr: 'name' | 'property' | 'itemprop', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export interface CapturedSeoMeta {
  title: string;
  socialTitle: string;
  description: string;
  socialDescription: string;
  canonicalUrl: string;
  noindex: boolean;
  ogImage: string;
  jsonLdString: string;
}

let ssrCollector: ((meta: CapturedSeoMeta) => void) | null = null;

export function setSsrSeoCollector(fn: ((meta: CapturedSeoMeta) => void) | null): void {
  ssrCollector = fn;
}

export const SeoHead: React.FC<SeoHeadProps> = ({
  title,
  ogTitle,
  description,
  ogDescription,
  path,
  noindex = false,
  ogImage = DEFAULT_OG_IMAGE,
  jsonLd,
}) => {
  const canonicalUrl = `${SITE_URL}${path === '/' ? '/' : path.replace(/\/+$/, '')}`;
  const socialTitle = ogTitle || title;
  const socialDescription = ogDescription || (description.length > 124 ? `${description.slice(0, 121).trimEnd()}...` : description);
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : '';

  if (typeof window === 'undefined' && ssrCollector) {
    ssrCollector({
      title,
      socialTitle,
      description,
      socialDescription,
      canonicalUrl,
      noindex,
      ogImage,
      jsonLdString,
    });
  }

  useEffect(() => {
    document.title = title;

    upsertMeta('name', 'description', description);
    upsertMeta(
      'name',
      'robots',
      noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertCanonical(canonicalUrl);

    // Schema.org / WhatsApp itemprop
    upsertMeta('itemprop', 'name', socialTitle);
    upsertMeta('itemprop', 'description', socialDescription);
    upsertMeta('itemprop', 'image', ogImage);

    // Open Graph
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:locale', 'en_NG');
    upsertMeta('property', 'og:site_name', 'ExtremeSolutions Academy');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', socialTitle);
    upsertMeta('property', 'og:description', socialDescription);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('property', 'og:image:secure_url', ogImage);
    upsertMeta('property', 'og:image:type', ogImage.includes('.png') ? 'image/png' : 'image/jpeg');
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
    upsertMeta('property', 'og:image:alt', socialTitle);

    // Twitter / X
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:url', canonicalUrl);
    upsertMeta('name', 'twitter:title', socialTitle);
    upsertMeta('name', 'twitter:description', socialDescription);
    upsertMeta('name', 'twitter:image', ogImage);
    upsertMeta('name', 'twitter:image:alt', socialTitle);

    // Dynamic JSON-LD Structured Data
    const existingScript = document.head.querySelector('script[data-seo-jsonld="route"]');
    if (existingScript) {
      existingScript.remove();
    }

    if (jsonLdString) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo-jsonld', 'route');
      script.textContent = jsonLdString;
      document.head.appendChild(script);
    }
  }, [title, socialTitle, description, socialDescription, canonicalUrl, noindex, ogImage, jsonLdString]);

  return null;
};
