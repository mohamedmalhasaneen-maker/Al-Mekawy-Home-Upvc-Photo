import { useEffect } from 'react';

export interface DocumentSeoOptions {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
}

const SITE_NAME = 'Al-Mekawy Home Photo';
const DEFAULT_OG_IMAGE = 'https://al-mekawy-home-upvc-photo.vercel.app/pwa-512x512.png';

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Synchronizes document title, meta description, robots, canonical URL,
 * Open Graph, and Twitter Card metadata on route changes.
 */
export function useDocumentSeo({
  title,
  description,
  canonicalUrl,
  robots,
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE,
}: DocumentSeoOptions) {
  useEffect(() => {
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', robots);
    upsertMeta('name', 'googlebot', robots);
    upsertCanonical(canonicalUrl);

    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', SITE_NAME);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:image', ogImage);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', ogImage);
  }, [title, description, canonicalUrl, robots, ogType, ogImage]);
}
