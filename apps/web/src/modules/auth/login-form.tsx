'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';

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
      const response = await fetch(`${API}/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: data.get('identifier'), password: data.get('password') }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? 'No se pudo iniciar sesión');
      sessionStorage.setItem('access_token', body.data.accessToken);
      router.push('/dashboard');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado');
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
