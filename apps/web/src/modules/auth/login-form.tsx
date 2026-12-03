'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, reportError } from '../../lib/api-client';

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    const data = new FormData(event.currentTarget);
    try {
      const body = await apiFetch<{ data: { accessToken: string } }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: data.get('identifier'), password: data.get('password') }),
        },
        false,
      );
      sessionStorage.setItem('access_token', body.data.accessToken);
      router.push('/dashboard');
    } catch (e) {
      setError(reportError(e, 'LoginForm.submit', 'No se pudo iniciar sesión'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <span className="brand">AB</span>
      <span className="eyebrow">Acceso seguro</span>
      <h1>Iniciar sesión</h1>
      <p>Ingresa tus credenciales para administrar tu negocio.</p>
      <label>
        Usuario o correo
        <input name="identifier" autoComplete="username" placeholder="usuario@empresa.pe" required />
      </label>
      <label>
        Contraseña
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          minLength={8}
          required
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" type="submit" disabled={loading}>
        {loading ? 'Verificando…' : 'Ingresar al panel'}
      </button>
      <small>Sesiones protegidas con Argon2id y renovación segura.</small>
    </form>
  );
}
