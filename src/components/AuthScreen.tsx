import { useEffect, useState } from 'react'
import { cloud } from '../lib/cloud'

interface Props {
  onSignedIn: () => void
}

interface PendingOtp {
  email: string
  verificationId: string
  isExistingUser: boolean
}

export default function AuthScreen({ onSignedIn }: Props) {
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState<PendingOtp | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    if (countdown <= 0) return
    const timer = setTimeout(() => setCountdown((n) => n - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown])

  const sendCode = async () => {
    // 统一转小写：服务端判断“是否老用户”时区分大小写，
    // 大写字母会被当成新邮箱重新注册，导致数据“丢失”
    const value = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('请输入正确的邮箱地址')
      return
    }
    setError('')
    setBusy(true)
    try {
      const sent = await cloud.auth.sendOtp({ email: value })
      if (sent.error) {
        setError(sent.error.message ?? '验证码发送失败')
        return
      }
      setPending({
        email: value,
        verificationId: sent.data.verificationId,
        isExistingUser: sent.data.isExistingUser,
      })
      setStep('code')
      setCountdown(60)
    } catch (e) {
      setError((e as Error)?.message ?? '网络异常，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    if (!pending) {
      setError('请先获取验证码')
      return
    }
    if (!code.trim()) {
      setError('请输入收到的验证码')
      return
    }
    setError('')
    setBusy(true)
    try {
      const done = await cloud.auth.verifyOtp({
        email: pending.email,
        verificationId: pending.verificationId,
        isExistingUser: pending.isExistingUser,
        token: code.trim(),
      })
      if (done.error) {
        setError(done.error.message ?? '验证码不正确')
        return
      }
      setCode('')
      setPending(null)
      onSignedIn()
    } catch (e) {
      setError((e as Error)?.message ?? '网络异常，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__logo">✓</div>
        <h1 className="auth__title">任务清单</h1>
        <p className="auth__sub">
          用邮箱登录，任务会同步到云端。手机上添加，电脑上也能看到。
        </p>

        {step === 'email' ? (
          <>
            <div className="field">
              <div className="field__label">邮箱</div>
              <input
                className="input"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') sendCode()
                }}
              />
            </div>
            <button className="btn btn--primary btn--block" onClick={sendCode} disabled={busy}>
              {busy ? '发送中…' : '获取验证码'}
            </button>
          </>
        ) : (
          <>
            <div className="field">
              <div className="field__label">验证码已发送到 {pending?.email}</div>
              <input
                className="input"
                type="text"
                inputMode="numeric"
                maxLength={8}
                placeholder="输入验证码"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value)
                  setError('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') verify()
                }}
              />
            </div>
            <button className="btn btn--primary btn--block" onClick={verify} disabled={busy}>
              {busy ? '验证中…' : '登录 / 注册'}
            </button>
            <div className="code-row">
              <button
                className="btn"
                style={{ flex: 1 }}
                onClick={() => {
                  setStep('email')
                  setError('')
                }}
              >
                换个邮箱
              </button>
              <button
                className="btn"
                style={{ flex: 1 }}
                onClick={sendCode}
                disabled={busy || countdown > 0}
              >
                {countdown > 0 ? `${countdown}s 后重发` : '重新发送'}
              </button>
            </div>
          </>
        )}

        <div className="auth__error">{error}</div>
      </div>
    </div>
  )
}
