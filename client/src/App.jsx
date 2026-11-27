
import { useEffect, useState } from 'react';

const API = '/api';

// --------------------------------------------------
// 1. REUSABLE API REQUEST FUNCTION
// --------------------------------------------------

async function request(endpoint, options = {}) {
  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || 'Something went wrong. Please try again.'
    );
  }

  return data;
}

// --------------------------------------------------
// 2. REUSABLE FORM INPUT
// --------------------------------------------------

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  autoComplete
}) {
  return (
    <div>
      <label style={styles.label}>
        {label}
      </label>

      <input
        style={styles.input}
        type={type}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
      />
    </div>
  );
}

// --------------------------------------------------
// 3. APPLICATION STYLING
// --------------------------------------------------

const styles = {
  page: {
    minHeight: '100vh',
    background: '#f3f5f9',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '30px 16px',
    fontFamily: 'Arial, sans-serif',
    color: '#172033'
  },

  card: {
    background: '#ffffff',
    width: '100%',
    maxWidth: '460px',
    padding: '36px',
    borderRadius: '16px',
    boxShadow: '0 12px 40px rgba(20, 35, 65, 0.09)',
    boxSizing: 'border-box'
  },

  logo: {
    fontSize: '14px',
    fontWeight: 'bold',
    letterSpacing: '2px',
    color: '#3457d5',
    marginBottom: '24px'
  },

  heading: {
    fontSize: '28px',
    margin: '0 0 10px',
    color: '#172033'
  },

  description: {
    color: '#687386',
    lineHeight: 1.6,
    marginBottom: '26px',
    fontSize: '14px'
  },

  label: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 'bold',
    marginBottom: '8px'
  },

  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '13px 14px',
    border: '1px solid #d9deea',
    borderRadius: '8px',
    fontSize: '15px',
    marginBottom: '18px',
    outlineColor: '#3457d5'
  },

  button: {
    width: '100%',
    padding: '14px',
    background: '#3457d5',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '15px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginTop: '5px'
  },

  secondaryButton: {
    width: '100%',
    padding: '12px',
    background: '#eef1ff',
    color: '#3457d5',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginTop: '12px'
  },

  link: {
    color: '#3457d5',
    cursor: 'pointer',
    fontSize: '14px',
    textDecoration: 'none',
    fontWeight: 'bold'
  },

  notice: {
    padding: '12px',
    borderRadius: '8px',
    background: '#eef8f1',
    color: '#216b3b',
    fontSize: '14px',
    marginBottom: '18px',
    lineHeight: 1.5
  },

  error: {
    padding: '12px',
    borderRadius: '8px',
    background: '#fff0f0',
    color: '#b42318',
    fontSize: '14px',
    marginBottom: '18px',
    lineHeight: 1.5
  },

  footer: {
    textAlign: 'center',
    marginTop: '24px',
    color: '#687386',
    fontSize: '14px'
  },

  qr: {
    display: 'block',
    width: '210px',
    maxWidth: '100%',
    margin: '0 auto 18px',
    border: '1px solid #e3e6ee',
    borderRadius: '8px'
  },

  codeList: {
    background: '#f3f5f9',
    border: '1px solid #e0e4ed',
    padding: '16px',
    borderRadius: '8px',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
    fontFamily: 'monospace',
    fontSize: '14px',
    textAlign: 'center'
  }
};

// --------------------------------------------------
// 4. MAIN APPLICATION
// --------------------------------------------------

export default function App() {
  // Current screen
  const [page, setPage] = useState('login');

  // Application status
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Signed-in user
  const [user, setUser] = useState(null);

  // Form information
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Registration and security information
  const [registration, setRegistration] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [resetToken, setResetToken] = useState('');

  // --------------------------------------------------
  // 5. CHECK EXISTING LOGIN
  // --------------------------------------------------

  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const token = params.get('token');

    if (
      window.location.pathname === '/reset-password' &&
      token
    ) {
      setResetToken(token);
      setPage('reset');
      return;
    }

    request('/auth/me')
      .then(data => {
        setUser(data.user);
        setPage('dashboard');
      })
      .catch(() => {
        setPage('login');
      });
  }, []);

  // --------------------------------------------------
  // 6. MESSAGE AND NAVIGATION HELPERS
  // --------------------------------------------------

  function clearMessages() {
    setError('');
    setMessage('');
  }

  function changePage(nextPage) {
    clearMessages();
    setPage(nextPage);
    setCode('');
    setRecoveryCode('');
  }

  // --------------------------------------------------
  // 7. REGISTER NEW ACCOUNT
  // --------------------------------------------------

  async function handleRegister(event) {
    event.preventDefault();

    clearMessages();
    setLoading(true);

    try {
      const data = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password
        })
      });

      setRegistration(data);
      setMessage(data.message);
      setPage('setup');

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // 8. RESUME TWO-FACTOR SETUP
  // --------------------------------------------------

  async function handleResumeTwoFactor() {
    const data = await request('/auth/resume-2fa', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password
      })
    });

    setRegistration(data);
    setCode('');
    setPage('setup');
    setMessage(data.message);
  }

  // --------------------------------------------------
  // 9. VERIFY AND ENABLE TWO-FACTOR AUTHENTICATION
  // --------------------------------------------------

  async function handleSetupTwoFactor(event) {
    event.preventDefault();

    clearMessages();
    setLoading(true);

    try {
      const data = await request('/auth/setup-2fa', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          code
        })
      });

      setUser(data.user);
      setRecoveryCodes(data.recoveryCodes || []);

      setCode('');
      setPassword('');

      setPage('recovery');
      setMessage(data.message);

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // 10. SIGN IN
  // --------------------------------------------------

  async function handleLogin(event) {
    event.preventDefault();

    clearMessages();
    setLoading(true);

    try {
      const body = {
        email,
        password
      };

      if (page === 'recovery-login') {
        body.recoveryCode = recoveryCode;
      } else if (page === 'verify') {
        body.code = code;
      }

      const data = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body)
      });

      // Account has not completed 2FA setup.
      if (data.requiresTwoFactorSetup) {
        await handleResumeTwoFactor();
        return;
      }

      // Password accepted, but authenticator code is required.
      if (data.requiresTwoFactor) {
        setPage('verify');

        setMessage(
          'Password accepted. Now enter your authenticator code.'
        );

        return;
      }

      // Successful login.
      setUser(data.user);
      setPage('dashboard');

      setMessage(data.message);

      setPassword('');
      setCode('');
      setRecoveryCode('');

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // 11. SIGN OUT
  // --------------------------------------------------

  async function handleLogout() {
    clearMessages();
    setLoading(true);

    try {
      await request('/auth/logout', {
        method: 'POST'
      });

      setUser(null);
      setEmail('');
      setPassword('');
      setCode('');
      setRecoveryCode('');
      setRecoveryCodes([]);
      setRegistration(null);

      setPage('login');

      setMessage('You have signed out successfully.');

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // 12. FORGOT PASSWORD
  // --------------------------------------------------

  async function handleForgotPassword(event) {
    event.preventDefault();

    clearMessages();
    setLoading(true);

    try {
      const data = await request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({
          email
        })
      });

      setMessage(
        data.message +
        ' Check the server terminal for the development reset link.'
      );

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // 13. RESET PASSWORD
  // --------------------------------------------------

  async function handleResetPassword(event) {
    event.preventDefault();

    clearMessages();
    setLoading(true);

    try {
      const data = await request('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          token: resetToken,
          password: newPassword
        })
      });

      window.history.replaceState({}, '', '/');

      setPassword('');
      setNewPassword('');
      setPage('login');

      setMessage(data.message);

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // 14. REGENERATE RECOVERY CODES
  // --------------------------------------------------

  async function handleRegenerateRecoveryCodes(event) {
    event.preventDefault();

    clearMessages();
    setLoading(true);

    try {
      const data = await request('/auth/recovery-codes', {
        method: 'POST',
        body: JSON.stringify({
          code
        })
      });

      setRecoveryCodes(data.recoveryCodes || []);

      setCode('');
      setPage('recovery');

      setMessage(data.message);

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // 15. COPY RECOVERY CODES
  // --------------------------------------------------

  async function copyRecoveryCodes() {
    try {
      await navigator.clipboard.writeText(
        recoveryCodes.join('\n')
      );

      setMessage('Recovery codes copied to your clipboard.');
      setError('');

    } catch {
      setError(
        'Could not copy the codes. Please copy them manually.'
      );
    }
  }

  // --------------------------------------------------
  // 16. REUSABLE FEEDBACK
  // --------------------------------------------------

  function Feedback() {
    return (
      <>
        {error && (
          <div role="alert" style={styles.error}>
            {error}
          </div>
        )}

        {message && (
          <div role="status" style={styles.notice}>
            {message}
          </div>
        )}
      </>
    );
  }

  // --------------------------------------------------
  // 17. REUSABLE SUBMIT BUTTON
  // --------------------------------------------------

  function SubmitButton({ children }) {
    return (
      <button
        style={{
          ...styles.button,
          opacity: loading ? 0.7 : 1
        }}
        type="submit"
        disabled={loading}
      >
        {loading ? 'Please wait...' : children}
      </button>
    );
  }

  // --------------------------------------------------
  // 18. REUSABLE FOOTER
  // --------------------------------------------------

  function Footer({ children }) {
    return (
      <div style={styles.footer}>
        {children}
      </div>
    );
  }

  // --------------------------------------------------
  // 19. APPLICATION INTERFACE
  // --------------------------------------------------

  return (
    <main style={styles.page}>
      <section style={styles.card}>

        <div style={styles.logo}>
          DEV3 STUDIO
        </div>

        <Feedback />

        {/* ------------------------------------------ */}
        {/* SIGN IN */}
        {/* ------------------------------------------ */}

        {page === 'login' && (
          <>
            <h1 style={styles.heading}>
              Welcome back
            </h1>

            <p style={styles.description}>
              Sign in to access your account.
            </p>

            <form onSubmit={handleLogin}>
              <Field
                label="Email address"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="you@example.com"
                autoComplete="email"
              />

              <Field
                label="Password"
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="Enter your password"
                autoComplete="current-password"
              />

              <SubmitButton>
                Continue
              </SubmitButton>
            </form>

            <Footer>
              <p>
                <span
                  style={styles.link}
                  onClick={() => changePage('forgot')}
                >
                  Forgot your password?
                </span>
              </p>

              <p>
                Don't have an account?{' '}
                <span
                  style={styles.link}
                  onClick={() => changePage('register')}
                >
                  Create one
                </span>
              </p>
            </Footer>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* REGISTER */}
        {/* ------------------------------------------ */}

        {page === 'register' && (
          <>
            <h1 style={styles.heading}>
              Create account
            </h1>

            <p style={styles.description}>
              Create your account and set up two-factor authentication.
            </p>

            <form onSubmit={handleRegister}>
              <Field
                label="Email address"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="you@example.com"
                autoComplete="email"
              />

              <Field
                label="Password"
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="At least 12 characters"
                autoComplete="new-password"
              />

              <SubmitButton>
                Create account
              </SubmitButton>
            </form>

            <Footer>
              Already have an account?{' '}
              <span
                style={styles.link}
                onClick={() => changePage('login')}
              >
                Sign in
              </span>
            </Footer>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* TWO-FACTOR SETUP */}
        {/* ------------------------------------------ */}

        {page === 'setup' && registration && (
          <>
            <h1 style={styles.heading}>
              Set up two-factor authentication
            </h1>

            <p style={styles.description}>
              Scan this QR code using an authenticator app,
              such as Google Authenticator or Microsoft
              Authenticator. Then enter the six-digit code
              shown in the app.
            </p>

            <img
              src={registration.qrCode}
              alt="Authenticator setup QR code"
              style={styles.qr}
            />

            <p style={{
              fontSize: '13px',
              color: '#687386'
            }}>
              Can't scan the QR code? Enter this secret manually:
            </p>

            <p style={{
              background: '#f3f5f9',
              padding: '12px',
              borderRadius: '8px',
              wordBreak: 'break-all',
              fontFamily: 'monospace',
              textAlign: 'center'
            }}>
              {registration.manualSecret}
            </p>

            <form onSubmit={handleSetupTwoFactor}>
              <Field
                label="Six-digit authenticator code"
                value={code}
                onChange={value =>
                  setCode(
                    value.replace(/\D/g, '').slice(0, 6)
                  )
                }
                placeholder="000000"
                autoComplete="one-time-code"
              />

              <SubmitButton>
                Verify and enable 2FA
              </SubmitButton>
            </form>

            <Footer>
              <span
                style={styles.link}
                onClick={() => changePage('login')}
              >
                Back to sign in
              </span>
            </Footer>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* AUTHENTICATOR VERIFICATION */}
        {/* ------------------------------------------ */}

        {page === 'verify' && (
          <>
            <h1 style={styles.heading}>
              Verify it's you
            </h1>

            <p style={styles.description}>
              Enter the six-digit code from your authenticator
              app to finish signing in.
            </p>

            <form onSubmit={handleLogin}>
              <Field
                label="Authenticator code"
                value={code}
                onChange={value =>
                  setCode(
                    value.replace(/\D/g, '').slice(0, 6)
                  )
                }
                placeholder="000000"
                autoComplete="one-time-code"
              />

              <SubmitButton>
                Verify and sign in
              </SubmitButton>
            </form>

            <Footer>
              <span
                style={styles.link}
                onClick={() => changePage('recovery-login')}
              >
                Use a recovery code instead
              </span>
            </Footer>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* RECOVERY CODE LOGIN */}
        {/* ------------------------------------------ */}

        {page === 'recovery-login' && (
          <>
            <h1 style={styles.heading}>
              Use a recovery code
            </h1>

            <p style={styles.description}>
              Enter one of the backup codes you saved when
              setting up your account. Each code can only
              be used once.
            </p>

            <form onSubmit={handleLogin}>
              <Field
                label="Recovery code"
                value={recoveryCode}
                onChange={setRecoveryCode}
                placeholder="Enter your recovery code"
              />

              <SubmitButton>
                Verify and sign in
              </SubmitButton>
            </form>

            <Footer>
              <span
                style={styles.link}
                onClick={() => changePage('verify')}
              >
                Back to authenticator code
              </span>
            </Footer>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* DISPLAY RECOVERY CODES */}
        {/* ------------------------------------------ */}

        {page === 'recovery' && (
          <>
            <h1 style={styles.heading}>
              Save your recovery codes
            </h1>

            <p style={styles.description}>
              Your two-factor authentication is enabled.
              Save these codes somewhere safe. Each code can
              only be used once. They will not be shown again
              after you leave this screen.
            </p>

            <div style={styles.codeList}>
              {recoveryCodes.map(item => (
                <div key={item}>
                  {item}
                </div>
              ))}
            </div>

            <button
              type="button"
              style={styles.secondaryButton}
              onClick={copyRecoveryCodes}
            >
              Copy recovery codes
            </button>

            <button
              type="button"
              style={styles.button}
              onClick={() => {
                setRecoveryCodes([]);
                changePage('dashboard');
              }}
            >
              I have saved my codes — continue
            </button>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* DASHBOARD */}
        {/* ------------------------------------------ */}

        {page === 'dashboard' && (
          <>
            <h1 style={styles.heading}>
              Your dashboard
            </h1>

            <p style={styles.description}>
              You are successfully signed in.
            </p>

            <div style={styles.notice}>
              <strong>Account</strong>

              <p>{user?.email}</p>

              <p>
                Two-factor authentication is enabled.
              </p>
            </div>

            <h3>Account security</h3>

            <p style={styles.description}>
              You can generate a new set of recovery codes.
              This will invalidate your previous unused codes.
            </p>

            <form onSubmit={handleRegenerateRecoveryCodes}>
              <Field
                label="Authenticator code"
                value={code}
                onChange={value =>
                  setCode(
                    value.replace(/\D/g, '').slice(0, 6)
                  )
                }
                placeholder="Enter your six-digit code"
                autoComplete="one-time-code"
              />

              <SubmitButton>
                Generate new recovery codes
              </SubmitButton>
            </form>

            <button
              type="button"
              style={{
                ...styles.secondaryButton,
                background: '#fff0f0',
                color: '#b42318'
              }}
              onClick={handleLogout}
              disabled={loading}
            >
              Sign out
            </button>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* FORGOT PASSWORD */}
        {/* ------------------------------------------ */}

        {page === 'forgot' && (
          <>
            <h1 style={styles.heading}>
              Reset your password
            </h1>

            <p style={styles.description}>
              Enter your email address. If an account exists,
              password reset instructions will be generated.
            </p>

            <form onSubmit={handleForgotPassword}>
              <Field
                label="Email address"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="you@example.com"
                autoComplete="email"
              />

              <SubmitButton>
                Request reset link
              </SubmitButton>
            </form>

            <Footer>
              <span
                style={styles.link}
                onClick={() => changePage('login')}
              >
                Back to sign in
              </span>
            </Footer>
          </>
        )}

        {/* ------------------------------------------ */}
        {/* RESET PASSWORD */}
        {/* ------------------------------------------ */}

        {page === 'reset' && (
          <>
            <h1 style={styles.heading}>
              Choose a new password
            </h1>

            <p style={styles.description}>
              Enter a new password of at least 12 characters.
            </p>

            <form onSubmit={handleResetPassword}>
              <Field
                label="New password"
                type="password"
                value={newPassword}
                onChange={setNewPassword}
                placeholder="At least 12 characters"
                autoComplete="new-password"
              />

              <SubmitButton>
                Update password
              </SubmitButton>
            </form>
          </>
        )}

      </section>
    </main>
  );
}
