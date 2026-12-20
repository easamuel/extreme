import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './App';
import { CapturedSeoMeta, setSsrSeoCollector } from './components/SeoHead';

export function renderRoute(url: string): { html: string; seo: CapturedSeoMeta | null } {
  let captured: CapturedSeoMeta | null = null;
  setSsrSeoCollector((meta) => {
    captured = meta;
  });

  try {
    const html = renderToString(
      <React.StrictMode>
        <StaticRouter location={url}>
          <AuthProvider>
            <AppShell />
          </AuthProvider>
        </StaticRouter>
      </React.StrictMode>
    );
    return { html, seo: captured };
  } finally {
    setSsrSeoCollector(null);
  }
}
