import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { login } from '../auth/auth'
import BrandMark from '../components/BrandMark'
import Icon from '../components/Icon'

const inputWrap =
  'flex h-[50px] items-center gap-2.5 rounded-xl border-[1.5px] border-line bg-[#fbfcfe] pl-3.5 pr-2 text-ink-2 transition ' +
  'focus-within:border-brand focus-within:bg-white focus-within:ring-4 focus-within:ring-brand/10'
const input = 'h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-2/70'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(location.state?.expired ? 'Your session expired. Please log in again.' : '')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }
    setLoading(true)
    try {
      await login(email.trim(), password)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      setError(err.status === 401 ? 'Wrong email or password.' : err.message)
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(360px,1fr)_minmax(400px,1.1fr)]">
      {/* brand panel (desktop only) */}
      <aside className="bg-linear-135 from-brand-light via-brand to-brand-dark relative hidden flex-col justify-center gap-5 overflow-hidden p-14 text-white lg:flex">
        <div className="pointer-events-none absolute -top-36 -right-40 size-[420px] rounded-full border-[50px] border-white/[0.07]" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 size-[300px] rounded-full border-[50px] border-accent/15" />
        <BrandMark size="lg" light />
        <h1 className="text-[40px] font-extrabold tracking-tight">
          psofts <span className="text-accent">Admin</span>
        </h1>
        <p className="max-w-sm text-[17px] leading-relaxed text-white/90">
          Manage your students, tests, results and enquiries in one place.
        </p>
        <ul className="mt-2 grid gap-3">
          {['Live numbers from your institute', 'Secure sign-in for owners and staff', 'Works on desktop and mobile'].map((t) => (
            <li key={t} className="flex items-center gap-2.5 text-[15px]">
              <span className="grid size-[22px] place-items-center rounded-full bg-accent text-xs font-extrabold text-[#3a2a00]">✓</span>
              {t}
            </li>
          ))}
        </ul>
      </aside>

      {/* form */}
      <main className="grid place-items-center px-5 py-8">
        <form className="grid w-full max-w-[400px] gap-[18px]" onSubmit={submit} noValidate>
          <div className="mb-1.5 grid gap-1.5">
            <div className="mb-2 lg:hidden">
              <BrandMark />
            </div>
            <h2 className="text-[28px] font-extrabold tracking-tight">Welcome back</h2>
            <p className="text-ink-2">Log in to your admin dashboard</p>
          </div>

          {error && (
            <div role="alert" className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              <Icon name="alert" size={18} className="shrink-0" />
              {error}
            </div>
          )}

          <label className="grid gap-2">
            <span className="text-sm font-semibold">Email</span>
            <div className={inputWrap}>
              <Icon name="mail" size={18} />
              <input
                className={input}
                type="email"
                autoComplete="username"
                placeholder="you@institute.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-semibold">Password</span>
            <div className={inputWrap}>
              <Icon name="lock" size={18} />
              <input
                className={input}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-page hover:text-ink"
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="bg-linear-135 from-brand-light via-brand to-brand-dark inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl text-[15px] font-bold text-white shadow-lg shadow-brand/30 transition hover:shadow-xl hover:shadow-brand/40 active:translate-y-px disabled:cursor-progress disabled:opacity-75"
          >
            {loading && <span className="size-[18px] animate-spin rounded-full border-[2.5px] border-white/40 border-t-white" aria-hidden="true" />}
            {loading ? 'Logging in…' : 'Log in'}
          </button>

          <p className="text-center text-[13px] text-ink-2">Staff accounts use the email and password their admin created.</p>
        </form>
      </main>
    </div>
  )
}
