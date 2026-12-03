'use client';

import { useEffect } from 'react';
import './styles.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[GlobalErrorBoundary] Error crítico de la aplicación', error);
  }, [error]);

  return (
    <html lang="es">
      <body>
        <main className="center">
          <section className="card form" role="alert">
            <span className="eyebrow">Error crítico</span>
            <h1>La aplicación no pudo iniciar</h1>
            <p>{error.message || 'Ocurrió un error inesperado'}</p>
            {error.digest && <small>Referencia: {error.digest}</small>}
            <button className="primary" type="button" onClick={reset}>
              Reintentar
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
