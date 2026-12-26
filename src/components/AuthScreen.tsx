import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import type { StoredAccount, UserProfile } from '../types/legal';
import {
  authenticateAccount,
  deleteLocalAccount,
  getDemoProfile,
  isUsingMemoryFallback,
  loadAccounts,
} from '../utils/storage';
import { LEGAL_AREAS } from '../data/legislation';
import { Monogram } from './Monogram';

interface AuthScreenProps {
  onAuthenticated: (profile: UserProfile, remember: boolean) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [accounts, setAccounts] = useState<StoredAccount[]>(() => loadAccounts());
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [inpre, setInpre] = useState('');
  const [primaryArea, setPrimaryArea] = useState(LEGAL_AREAS[1].label);
  const [password, setPassword] = useState('');

  const memoryFallback = isUsingMemoryFallback();

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setError('');
    setPassword('');
    setShowPassword(false);
  }

  function mapFirebaseAuthError(err: unknown): string {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
    switch (code) {
      case 'auth/operation-not-allowed':
        return 'El acceso con correo y contraseña aún no está activado en Firebase Console. Usa «Continuar con Google» o actívalo en Authentication > Sign-in method.';
      case 'auth/email-already-in-use':
        return 'Ya existe una cuenta registrada con este correo en Firebase.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Correo o contraseña incorrectos.';
      case 'auth/weak-password':
        return 'La contraseña debe tener al menos 6 caracteres.';
      case 'auth/invalid-email':
        return 'Ingresa un correo electrónico válido.';
      case 'auth/popup-closed-by-user':
        return 'Se cerró la ventana de Google antes de completar el inicio de sesión.';
      case 'auth/popup-blocked':
        return 'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes e intenta nuevamente.';
      case 'auth/too-many-requests':
        return 'Demasiados intentos seguidos. Espera un momento antes de volver a intentar.';
      default:
        return 'No se pudo completar la autenticación en Firebase. Intenta con Google o modo demostración.';
    }
  }

  async function handleGoogleSignIn() {
    setError('');
    setSubmitting(true);
    try {
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      const cred = await signInWithPopup(auth, googleProvider);
      const u = cred.user;
      const resolvedEmail = u.email || u.providerData.find((p) => p?.email)?.email || '';
      onAuthenticated(
        {
          id: u.uid,
          fullName: u.displayName || resolvedEmail.split('@')[0] || 'Abogado(a)',
          email: resolvedEmail,
          primaryArea: LEGAL_AREAS[1].label,
          createdAt: new Date().toISOString(),
          isCloud: true,
          emailVerified: u.emailVerified,
        },
        remember
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      if (mode === 'login') {
        try {
          const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
          const u = cred.user;
          onAuthenticated(
            {
              id: u.uid,
              fullName: u.displayName || u.email?.split('@')[0] || 'Abogado(a)',
              email: u.email || email.trim(),
              primaryArea: LEGAL_AREAS[1].label,
              createdAt: new Date().toISOString(),
              isCloud: true,
              emailVerified: u.emailVerified,
            },
            remember
          );
          return;
        } catch (fbErr) {
          // If it's a pre-existing local-only account on this device, allow local login fallback
          const localAttempt = await authenticateAccount(email, password);
          if (localAttempt.ok) {
            onAuthenticated(localAttempt.profile, remember);
            return;
          }
          setError(mapFirebaseAuthError(fbErr));
          return;
        }
      } else {
        if (!fullName.trim()) {
          setError('Ingresa tu nombre completo.');
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-fatal if verification mail cannot be sent immediately
        }
        onAuthenticated(
          {
            id: cred.user.uid,
            fullName: fullName.trim(),
            email: cred.user.email || email.trim(),
            inpre: inpre.trim() || undefined,
            primaryArea,
            createdAt: new Date().toISOString(),
            isCloud: true,
            emailVerified: cred.user.emailVerified,
          },
          remember
        );
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  function handleSelectLocalAccount(account: StoredAccount) {
    const { passwordSalt: _s, passwordHash: _h, ...profile } = account;
    onAuthenticated(profile, remember);
  }

  function handleRemoveLocalAccount(id: string) {
    deleteLocalAccount(id);
    setAccounts(loadAccounts());
  }

  function handleDemoAccess() {
    onAuthenticated(getDemoProfile(), remember);
  }

  return (
    <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
      {/* Panel izquierdo pizarra oscuro */}
      <aside className="flex flex-col justify-between bg-[#132030] px-8 py-10 text-white sm:px-12 lg:col-span-5 lg:px-14 lg:py-14">
        <div className="flex items-center gap-3">
          <Monogram size="md" inverted />
          <div className="leading-tight">
            <span className="block font-serif text-[17px] font-semibold tracking-tight text-white">
              AsistenteCJ
            </span>
            <span className="block text-[12px] tracking-[0.02em] text-slate-300">
              Escritorio Jurídico de Venezuela
            </span>
          </div>
        </div>

        <div className="my-12 max-w-md lg:my-0">
          <h1
            className="font-serif text-[32px] font-normal leading-[1.2] tracking-[-0.015em] text-white sm:text-[38px]"
            style={{ textWrap: 'balance' }}
          >
            Derecho venezolano, organizado con criterio.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-slate-300">
            Un entorno sobrio para el ejercicio diario del abogado en Venezuela: análisis de
            fallos, redacción forense versionada y referencia normativa con Gaceta Oficial.
          </p>

          <dl className="mt-10 divide-y divide-white/10 border-y border-white/10">
            <div className="py-4">
              <dt className="text-[14px] font-semibold text-white">Revisión de sentencias</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-slate-300">
                Hallazgos potenciales clasificados por nivel de riesgo, conclusión ejecutiva y
                recurso sugerido.
              </dd>
            </div>
            <div className="py-4">
              <dt className="text-[14px] font-semibold text-white">Redacción y versiones</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-slate-300">
                Escritos guiados con historial por versión, nota de cambios y exportación en Word,
                texto o PDF.
              </dd>
            </div>
            <div className="py-4">
              <dt className="text-[14px] font-semibold text-white">Biblioteca y Gacetas</dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-slate-300">
                Doce materias venezolanas con referencias verificadas a diciembre de 2026 e
                importación propia de normas.
              </dd>
            </div>
          </dl>
        </div>

        <div className="text-[12px] text-slate-400">
          Referencia institucional · Venezuela · Diciembre 2026
        </div>
      </aside>

      {/* Panel derecho blanco limpio */}
      <main className="flex flex-col justify-center bg-white px-6 py-10 sm:px-12 lg:col-span-7 lg:px-20">
        <div className="mx-auto w-full max-w-[440px]">
          <div className="mb-6">
            <h2 className="font-serif text-[26px] font-normal text-[#141921]">
              {mode === 'login' ? 'Acceso al escritorio' : 'Crear perfil profesional'}
            </h2>
            <p className="mt-1.5 text-[14px] text-[#525d6d]">
              {mode === 'login'
                ? 'Sincroniza tus expedientes en la nube con Firebase o explora el modo demostración.'
                : 'Tus expedientes, textos importados y preferencias quedarán aislados en tu cuenta.'}
            </p>
          </div>

          {/* Botón Google (pre-configurado con Firebase Auth) */}
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="mb-5 flex w-full items-center justify-center gap-2.5 rounded-md border border-[#e4e7ec] bg-white px-4 py-2.5 text-[14px] font-medium text-[#141921] transition-colors hover:bg-[#f6f7f8] disabled:opacity-60"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continuar con Google
          </button>

          <div className="mb-5 flex items-center gap-3 text-[12px] text-[#667085]">
            <span className="h-px flex-1 bg-[#e4e7ec]" />
            <span>o con correo y contraseña</span>
            <span className="h-px flex-1 bg-[#e4e7ec]" />
          </div>

          {/* Pestañas subrayadas */}
          <div
            role="tablist"
            aria-label="Tipo de acceso"
            className="mb-7 flex items-center gap-7 border-b border-[#e4e7ec]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`-mb-px whitespace-nowrap border-b-2 pb-3 text-[14px] font-medium transition-colors ${
                mode === 'login'
                  ? 'border-[#1b3a5c] text-[#1b3a5c]'
                  : 'border-transparent text-[#525d6d] hover:text-[#141921]'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`-mb-px whitespace-nowrap border-b-2 pb-3 text-[14px] font-medium transition-colors ${
                mode === 'register'
                  ? 'border-[#1b3a5c] text-[#1b3a5c]'
                  : 'border-transparent text-[#525d6d] hover:text-[#141921]'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          {/* Selector de cuentas locales si existen */}
          {mode === 'login' && accounts.length > 0 && (
            <section aria-label="Cuentas en este equipo" className="mb-7">
              <p className="mb-2.5 text-[12px] font-semibold tracking-wide text-[#525d6d]">
                Cuentas en este equipo
              </p>
              <div className="divide-y divide-[#e4e7ec] rounded-md border border-[#e4e7ec]">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#f6f7f8]"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectLocalAccount(acc)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate text-[14px] font-medium text-[#141921]">
                        {acc.fullName}
                      </span>
                      <span className="block truncate text-[12px] text-[#525d6d]">
                        {acc.email}
                        {acc.inpre ? ` · ${acc.inpre}` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveLocalAccount(acc.id)}
                      aria-label={`Eliminar cuenta ${acc.fullName}`}
                      className="shrink-0 rounded p-1.5 text-[#667085] hover:bg-[#fef3f2] hover:text-[#b42318]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1.5 block text-[13px] font-medium text-[#141921]"
                >
                  Nombre completo
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. Abg. Carlos Mendoza"
                  className="w-full rounded-md border border-[#e4e7ec] bg-white px-3.5 py-2.5 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-[13px] font-medium text-[#141921]"
              >
                Correo electrónico
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@escritorio.ve"
                className="w-full rounded-md border border-[#e4e7ec] bg-white px-3.5 py-2.5 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="auth-inpre"
                    className="mb-1.5 block text-[13px] font-medium text-[#141921]"
                  >
                    INPREABOGADO <span className="font-normal text-[#525d6d]">(opcional)</span>
                  </label>
                  <input
                    id="auth-inpre"
                    type="text"
                    value={inpre}
                    onChange={(e) => setInpre(e.target.value)}
                    placeholder="Ej. 198.420"
                    className="w-full rounded-md border border-[#e4e7ec] bg-white px-3.5 py-2.5 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auth-area"
                    className="mb-1.5 block text-[13px] font-medium text-[#141921]"
                  >
                    Área principal
                  </label>
                  <select
                    id="auth-area"
                    value={primaryArea}
                    onChange={(e) => setPrimaryArea(e.target.value)}
                    className="w-full rounded-md border border-[#e4e7ec] bg-white px-3 py-2.5 text-[14px] text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
                  >
                    {LEGAL_AREAS.map((area) => (
                      <option key={area.id} value={area.label}>
                        {area.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-[13px] font-medium text-[#141921]"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Ingresa tu contraseña'}
                  className="w-full rounded-md border border-[#e4e7ec] bg-white py-2.5 pr-20 pl-3.5 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-2.5 inline-flex -translate-y-1/2 items-center gap-1 rounded px-2 py-1 text-[12px] font-medium text-[#525d6d] hover:bg-[#f6f7f8] hover:text-[#141921]"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Ocultar
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Mostrar
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[#525d6d]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-[#d0d5dd] accent-[#1b3a5c]"
                />
                Mantener sesión
              </label>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-[#fecdca] bg-[#fef3f2] px-3.5 py-2.5 text-[13px] text-[#b42318]"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#1b3a5c] px-4 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#152e4a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Procesando…'
                : mode === 'login'
                  ? 'Entrar al escritorio'
                  : 'Crear cuenta y entrar'}
            </button>
          </form>

          <div className="mt-7 border-t border-[#e4e7ec] pt-5 text-center">
            <button
              type="button"
              onClick={handleDemoAccess}
              className="text-[13px] font-medium text-[#1b3a5c] underline decoration-[#1b3a5c]/30 underline-offset-4 transition-colors hover:text-[#152e4a] hover:decoration-[#152e4a]"
            >
              Entrar en modo demostración
            </button>
            <p className="mt-3 text-[12px] leading-relaxed text-[#667085]">
              {memoryFallback
                ? 'Este entorno restringe el almacenamiento persistente; tus perfiles funcionarán en memoria durante la sesión. Puedes exportar tu respaldo JSON desde Motor IA.'
                : 'Los perfiles locales se almacenan aislados en este equipo con verificación de contraseña mediante hash con sal y respaldo JSON exportable.'}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
