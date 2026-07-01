import { useState } from 'react';
import { signIn, confirmSignIn, fetchAuthSession, fetchUserAttributes, resetPassword, confirmResetPassword } from 'aws-amplify/auth';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../App';
import api from '../services/api';
import { motion } from 'framer-motion';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  InputAdornment,
  IconButton,
  CircularProgress,
  Stack,
} from '@mui/material';
import {
  Email,
  Visibility,
  VisibilityOff,
  LocalParking,
  DirectionsCar,
  QrCode2,
  Analytics,
  AccessTime,
} from '@mui/icons-material';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [needsNewPassword, setNeedsNewPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState(null); // null | 'email' | 'code'
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);
  const navigate = useNavigate();
  const { handleLoginSuccess } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await signIn({ username: email, password });

      if (result.isSignedIn) {
        await completeLogin();
      } else if (result.nextStep?.signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') {
        setNeedsNewPassword(true);
        setLoading(false);
        return;
      } else {
        setError('Sign in incomplete. Please try again.');
      }
    } catch (err) {
      if (err.name === 'NotAuthorizedException') {
        setError('Incorrect email or password.');
      } else if (err.name === 'UserNotConfirmedException') {
        setError('Please verify your email before logging in.');
      } else if (err.name === 'UserNotFoundException') {
        setError('No account found with this email.');
      } else {
        setError(err.message || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  async function completeLogin() {
    const session = await fetchAuthSession();
    const groups = session.tokens?.accessToken?.payload['cognito:groups'] || [];
    const role = groups.includes('admin') ? 'admin' : 'user';

    // Fetch user's name and phone from Cognito attributes
    let name = '';
    let phone = '';
    try {
      const attributes = await fetchUserAttributes();
      name = attributes.name || '';
      phone = attributes.phone_number || '';
    } catch {
      name = session.tokens?.idToken?.payload?.name || '';
    }

    // Sync user profile to backend (ensures DynamoDB record exists with correct data)
    try {
      await api.put('/users', {
        user_id: email,
        name: name,
        phone: phone,
        role: role,
      });
    } catch (e) {
      // Non-critical — user record will be auto-created on first API read
      console.error('User sync failed:', e);
    }

    handleLoginSuccess({ email }, role, name);
    navigate(role === 'admin' ? '/admin' : '/dashboard');
  }

  const handleNewPasswordSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) { setError('Password must be at least 8 characters'); return; }
    setError('');
    setLoading(true);
    try {
      const result = await confirmSignIn({
        challengeResponse: newPassword,
        options: {
          userAttributes: {
            name: email.split('@')[0],
          },
        },
      });
      if (result.isSignedIn) {
        await completeLogin();
      } else {
        setError('Failed to set new password. Try again.');
      }
    } catch (err) {
      setError(err.message || 'Failed to set new password.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!email.trim()) { setError('Please enter your email first'); return; }
    setError('');
    setLoading(true);
    try {
      await resetPassword({ username: email });
      setForgotStep('code');
    } catch (err) {
      setError(err.message || 'Failed to send reset code');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    if (resetNewPassword.length < 8) { setError('Password must be at least 8 characters'); return; }
    setError('');
    setLoading(true);
    try {
      await confirmResetPassword({ username: email, confirmationCode: resetCode.trim(), newPassword: resetNewPassword });
      setResetSuccess(true);
      setForgotStep(null);
      setTimeout(() => setResetSuccess(false), 5000);
    } catch (err) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: <AccessTime sx={{ fontSize: 28 }} />, text: 'Real-time slot availability' },
    { icon: <QrCode2 sx={{ fontSize: 28 }} />, text: 'QR-based entry & exit' },
    { icon: <Analytics sx={{ fontSize: 28 }} />, text: 'Smart analytics & pricing' },
  ];

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
      }}
    >
      {/* Left Side — Branding */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          width: '60%',
          background: 'linear-gradient(135deg, #1a237e 0%, #0097a7 50%, #00bcd4 100%)',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 6,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Background decorative elements */}
        <Box
          sx={{
            position: 'absolute',
            top: -100,
            right: -100,
            width: 300,
            height: 300,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.05)',
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            bottom: -80,
            left: -80,
            width: 250,
            height: 250,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.05)',
          }}
        />

        {/* Parking icons */}
        <Box sx={{ display: 'flex', gap: 2, mb: 4, opacity: 0.9 }}>
          <LocalParking sx={{ fontSize: 64, color: '#fff' }} />
          <DirectionsCar sx={{ fontSize: 64, color: '#fff' }} />
        </Box>

        {/* App name */}
        <Typography
          variant="h2"
          sx={{
            color: '#fff',
            fontWeight: 700,
            mb: 1,
            textAlign: 'center',
          }}
        >
          🅿️ PARK SYNC
        </Typography>

        {/* Tagline */}
        <Typography
          variant="h6"
          sx={{
            color: 'rgba(255,255,255,0.85)',
            fontWeight: 400,
            mb: 5,
            textAlign: 'center',
          }}
        >
          Cloud-Native Parking Management & Analytics Platform
        </Typography>

        {/* Feature bullets */}
        <Stack spacing={3} sx={{ maxWidth: 350 }}>
          {features.map((feature, index) => (
            <Box
              key={index}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                color: '#fff',
              }}
            >
              <Box
                sx={{
                  p: 1,
                  borderRadius: 2,
                  background: 'rgba(255,255,255,0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {feature.icon}
              </Box>
              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                {feature.text}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Box>

      {/* Right Side — Login Form */}
      <Box
        sx={{
          width: { xs: '100%', md: '40%' },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: { xs: 3, md: 6 },
          minHeight: { xs: '100vh', md: 'auto' },
          background: (theme) => theme.palette.background.default,
        }}
      >
        <motion.div
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          style={{ width: '100%', maxWidth: 420 }}
        >
          {/* Mobile branding */}
          <Box sx={{ display: { xs: 'block', md: 'none' }, textAlign: 'center', mb: 4 }}>
            <Typography variant="h4" sx={{ fontWeight: 700, color: 'primary.main' }}>
              🅿️ PARK SYNC
            </Typography>
          </Box>

          <Card
            elevation={0}
            sx={{
              p: { xs: 3, sm: 4 },
              boxShadow: '0 8px 40px rgba(0,0,0,0.08)',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <CardContent sx={{ p: 0 }}>
              <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
                Welcome Back
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
                Sign in to your account
              </Typography>

              {error && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
                  {error}
                </Alert>
              )}

              {needsNewPassword ? (
                <form onSubmit={handleNewPasswordSubmit}>
                  <Stack spacing={3}>
                    <Typography variant="body2" color="text.secondary">
                      You need to set a new password for your account.
                    </Typography>
                    <TextField
                      fullWidth
                      label="New Password"
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      required
                      autoFocus
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">
                              {showPassword ? <VisibilityOff /> : <Visibility />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                    />
                    <Button type="submit" variant="contained" fullWidth size="large" disabled={loading}
                      sx={{ py: 1.5, fontSize: '1rem', fontWeight: 600, borderRadius: 3 }}>
                      {loading ? <CircularProgress size={24} sx={{ color: '#fff' }} /> : 'Set New Password'}
                    </Button>
                  </Stack>
                </form>
              ) : (
              <form onSubmit={handleLogin}>
                <Stack spacing={3}>
                  <TextField
                    fullWidth
                    label="Email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Email color="action" />
                        </InputAdornment>
                      ),
                    }}
                  />

                  <TextField
                    fullWidth
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    autoComplete="current-password"
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            onClick={() => setShowPassword(!showPassword)}
                            edge="end"
                            size="small"
                          >
                            {showPassword ? <VisibilityOff /> : <Visibility />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                  />

                  <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                    <Button
                      type="submit"
                      variant="contained"
                      fullWidth
                      size="large"
                      disabled={loading}
                      sx={{
                        py: 1.5,
                        fontSize: '1rem',
                        fontWeight: 600,
                        borderRadius: 3,
                        background: 'linear-gradient(135deg, #1a237e 0%, #283593 100%)',
                        '&:hover': {
                          background: 'linear-gradient(135deg, #283593 0%, #3949ab 100%)',
                        },
                        '&:disabled': {
                          background: 'linear-gradient(135deg, #9fa8da 0%, #7986cb 100%)',
                          color: '#fff',
                        },
                      }}
                    >
                      {loading ? (
                        <CircularProgress size={24} sx={{ color: '#fff' }} />
                      ) : (
                        'Sign In'
                      )}
                    </Button>
                  </motion.div>
                </Stack>
              </form>
              )}

              {/* Forgot Password Flow */}
              {forgotStep === 'code' && (
                <form onSubmit={handleConfirmReset}>
                  <Stack spacing={3}>
                    <Typography variant="body2" color="text.secondary">
                      We sent a verification code to <strong>{email}</strong>. Enter it below with your new password.
                    </Typography>
                    <TextField fullWidth label="Verification Code" value={resetCode} onChange={(e) => setResetCode(e.target.value)} required autoFocus size="small" />
                    <TextField fullWidth label="New Password" type="password" value={resetNewPassword} onChange={(e) => setResetNewPassword(e.target.value)} required placeholder="Min 8 characters" size="small" />
                    <Button type="submit" variant="contained" fullWidth disabled={loading} sx={{ py: 1.2, borderRadius: 2, fontWeight: 600 }}>
                      {loading ? <CircularProgress size={22} sx={{ color: '#fff' }} /> : 'Reset Password'}
                    </Button>
                    <Button variant="text" size="small" onClick={() => { setForgotStep(null); setError(''); }} sx={{ textTransform: 'none' }}>Back to Login</Button>
                  </Stack>
                </form>
              )}

              {resetSuccess && (
                <Alert severity="success" sx={{ mt: 2, borderRadius: 2 }}>Password reset successful! Please sign in with your new password.</Alert>
              )}

              {/* Forgot Password Link */}
              {!forgotStep && !needsNewPassword && (
                <Typography variant="body2" sx={{ mt: 2, textAlign: 'center' }}>
                  <span onClick={handleForgotPassword} style={{ color: '#1a237e', fontWeight: 600, cursor: 'pointer', textDecoration: 'none' }}>
                    Forgot Password?
                  </span>
                </Typography>
              )}

              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 2, textAlign: 'center' }}
              >
                Don't have an account?{' '}
                <Link
                  to="/register"
                  style={{
                    color: '#1a237e',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  Register
                </Link>
              </Typography>
            </CardContent>
          </Card>
        </motion.div>
      </Box>
    </Box>
  );
}

export default Login;
