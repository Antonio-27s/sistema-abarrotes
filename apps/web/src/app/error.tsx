'use client';

import { useEffect } from 'react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[AppErrorBoundary] Error al renderizar la pantalla', error);
  }, [error]);

  return (
    <main className="center">
      <section className="card form" role="alert">
        <span className="eyebrow">Error de aplicación</span>
        <h1>No se pudo mostrar esta pantalla</h1>
        <p>{error.message || 'Ocurrió un error inesperado'}</p>
        {error.digest && <small>Referencia: {error.digest}</small>}
        <button className="primary" type="button" onClick={reset}>
          Reintentar
        </button>
      </section>
    </main>
  );
}
