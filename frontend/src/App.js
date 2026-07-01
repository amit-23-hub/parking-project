import { useState, useEffect, createContext, useContext, useMemo } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Amplify } from 'aws-amplify';
import { getCurrentUser, fetchAuthSession, signOut, fetchUserAttributes } from 'aws-amplify/auth';
import { ThemeProvider, CssBaseline, Box, Typography } from '@mui/material';
import { Toaster } from 'react-hot-toast';
import { AnimatePresence } from 'framer-motion';
import { getTheme } from './theme';
import PageTransition from './components/PageTransition';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import UserDashboard from './pages/UserDashboard';
import SlotBooking from './pages/SlotBooking';
import ZoneSelection from './pages/ZoneSelection';
import QRPass from './pages/QRPass';
import BookingHistory from './pages/MyBookings';
import WaitlistStatus from './pages/WaitlistStatus';
import AdminZoneManagement from './pages/AdminZoneManagement';
import AdminPricingConfig from './pages/AdminPricingConfig';
import AdminOccupancyHeatmap from './pages/AdminOccupancyHeatmap';
import AdminRevenueDashboard from './pages/AdminRevenueDashboard';
import AdminAlerts from './pages/AdminAlerts';
import QRScanner from './pages/QRScanner';
import NavigateToSlot from './pages/NavigateToSlot';
import AdminSecurityAlerts from './pages/AdminSecurityAlerts';
import RequestHelp from './pages/RequestHelp';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import AdminProfile from './pages/AdminProfile';
import AdminUserManagement from './pages/AdminUserManagement';
import Wallet from './pages/Wallet';

// Components
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import QuickActionFAB from './components/QuickActionFAB';
import AdminQuickStats from './components/AdminQuickStats';

import './App.css';

// Configure Amplify
Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: 'eu-north-1_sOHDXTC7p',
      userPoolClientId: '70igeqs37tcdk3ktcuchekb85i',
      loginWith: {
        email: true,
      },
    },
  },
});

// Auth Context
const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

function ProtectedRoute({ children, requiredRole }) {
  const { user, userRole, loading } = useAuth();

  if (loading) return <div className="loading-screen">Loading...</div>;
  if (!user) return <Navigate to="/" replace />;
  if (requiredRole && userRole !== requiredRole) {
    return <Navigate to={userRole === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  return children;
}

function App() {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState('user');
  const [userName, setUserName] = useState('');
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  const muiTheme = useMemo(() => getTheme(theme), [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(t => t === 'light' ? 'dark' : 'light');

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const currentUser = await getCurrentUser();

      const session = await fetchAuthSession();
      const groups = session.tokens?.accessToken?.payload['cognito:groups'] || [];
      setUserRole(groups.includes('admin') ? 'admin' : 'user');

      // Fetch user attributes for name and email
      let email = '';
      let name = '';
      try {
        const attributes = await fetchUserAttributes();
        email = attributes.email || '';
        name = attributes.name || '';
        setUserName(name);
      } catch {
        // Fallback to ID token
        email = session.tokens?.idToken?.payload?.email || '';
        name = session.tokens?.idToken?.payload?.name || '';
        setUserName(name);
      }

      // Set user with email (not just the UUID from getCurrentUser)
      setUser({ ...currentUser, email: email || currentUser.username });
    } catch {
      setUser(null);
      setUserRole('user');
      setUserName('');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await signOut();
    setUser(null);
    setUserRole('user');
    setUserName('');
  }

  function handleLoginSuccess(loggedInUser, role, name = '') {
    setUser(loggedInUser);
    setUserRole(role);
    setUserName(name);
  }

  const authValue = { user, userRole, userName, loading, handleLogout, handleLoginSuccess };

  if (loading) {
    return (
      <ThemeProvider theme={muiTheme}>
        <CssBaseline />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', flexDirection: 'column', gap: 2 }}>
          <Typography variant="h5" fontWeight={700} color="primary.main">🅿️ PARK SYNC</Typography>
          <Typography variant="body2" color="text.secondary">Loading...</Typography>
        </Box>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            borderRadius: '12px',
            background: theme === 'dark' ? '#333' : '#fff',
            color: theme === 'dark' ? '#fff' : '#333',
          },
        }}
      />
      <AuthContext.Provider value={authValue}>
        <Router>
          <div className="App">
            <AppRoutes
              user={user}
              userRole={userRole}
              handleLogout={handleLogout}
              theme={theme}
              toggleTheme={toggleTheme}
            />
          </div>
        </Router>
    </AuthContext.Provider>
    </ThemeProvider>
  );
}

/**
 * Inner routing component — uses useLocation for AnimatePresence page transitions.
 * Public routes (login/register) are full-screen.
 * Protected routes use Sidebar + TopBar layout.
 */
function AppRoutes({ user, userRole, handleLogout, theme, toggleTheme }) {
  const location = useLocation();
  const isPublicRoute = ['/', '/login', '/register'].includes(location.pathname);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Full-screen layout for public routes
  if (isPublicRoute) {
    return (
      <AnimatePresence mode="wait">
        <PageTransition key={location.pathname}>
          <Routes location={location}>
            <Route path="/" element={user ? <Navigate to={userRole === 'admin' ? '/admin' : '/dashboard'} replace /> : <Login />} />
            <Route path="/login" element={user ? <Navigate to={userRole === 'admin' ? '/admin' : '/dashboard'} replace /> : <Login />} />
            <Route path="/register" element={<Register />} />
          </Routes>
        </PageTransition>
      </AnimatePresence>
    );
  }

  // Sidebar layout for protected routes
  const sidebarWidth = sidebarCollapsed ? 70 : 260;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar
        isAdmin={userRole === 'admin'}
        onLogout={handleLogout}
        theme={theme}
        toggleTheme={toggleTheme}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          ml: { xs: 0, md: `${sidebarWidth}px` },
          width: { xs: '100%', md: `calc(100% - ${sidebarWidth}px)` },
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          transition: 'margin-left 0.3s ease, width 0.3s ease',
        }}
      >
        <TopBar themeMode={theme} />
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <AnimatePresence mode="wait">
            <PageTransition key={location.pathname}>
              <Routes location={location}>
                {/* User routes */}
                <Route path="/dashboard" element={
                  <ProtectedRoute><UserDashboard /></ProtectedRoute>
                } />
                <Route path="/booking" element={
                  <ProtectedRoute><ZoneSelection /></ProtectedRoute>
                } />
                <Route path="/booking/:zoneId" element={
                  <ProtectedRoute><SlotBooking /></ProtectedRoute>
                } />
                <Route path="/qr-pass/:bookingId" element={
                  <ProtectedRoute><QRPass /></ProtectedRoute>
                } />
                <Route path="/bookings" element={
                  <ProtectedRoute><BookingHistory /></ProtectedRoute>
                } />
                <Route path="/wallet" element={
                  <ProtectedRoute><Wallet /></ProtectedRoute>
                } />
                <Route path="/history" element={
                  <ProtectedRoute><BookingHistory /></ProtectedRoute>
                } />
                <Route path="/waitlist" element={
                  <ProtectedRoute><WaitlistStatus /></ProtectedRoute>
                } />
                <Route path="/navigate/:bookingId" element={
                  <ProtectedRoute><NavigateToSlot /></ProtectedRoute>
                } />
                <Route path="/help" element={
                  <ProtectedRoute><RequestHelp /></ProtectedRoute>
                } />
                <Route path="/profile" element={
                  <ProtectedRoute>{userRole === 'admin' ? <AdminProfile /> : <Profile />}</ProtectedRoute>
                } />
                <Route path="/scanner" element={
                  <ProtectedRoute><QRScanner /></ProtectedRoute>
                } />

                {/* Admin routes */}
                <Route path="/admin" element={
                  <ProtectedRoute requiredRole="admin"><AdminDashboard /></ProtectedRoute>
                } />
                <Route path="/admin/zones" element={
                  <ProtectedRoute requiredRole="admin"><AdminZoneManagement /></ProtectedRoute>
                } />
                <Route path="/admin/users" element={
                  <ProtectedRoute requiredRole="admin"><AdminUserManagement /></ProtectedRoute>
                } />
                <Route path="/admin/pricing" element={
                  <ProtectedRoute requiredRole="admin"><AdminPricingConfig /></ProtectedRoute>
                } />
                <Route path="/admin/heatmap" element={
                  <ProtectedRoute requiredRole="admin"><AdminOccupancyHeatmap /></ProtectedRoute>
                } />
                <Route path="/admin/revenue" element={
                  <ProtectedRoute requiredRole="admin"><AdminRevenueDashboard /></ProtectedRoute>
                } />
                <Route path="/admin/alerts" element={
                  <ProtectedRoute requiredRole="admin"><AdminAlerts /></ProtectedRoute>
                } />
                <Route path="/admin/security" element={
                  <ProtectedRoute requiredRole="admin"><AdminSecurityAlerts /></ProtectedRoute>
                } />

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </PageTransition>
          </AnimatePresence>
        </Box>

        {/* Floating Action Button (user) */}
        {userRole !== 'admin' && <QuickActionFAB />}

        {/* Admin Quick Stats Widget */}
        {userRole === 'admin' && <AdminQuickStats />}
      </Box>
    </Box>
  );
}

export default App;
