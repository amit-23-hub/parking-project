import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Box,
  Typography,
  IconButton,
  Avatar,
  Chip,
  Tooltip,
  Drawer,
  Stack,
  useMediaQuery,
  useTheme,
  Divider,
} from '@mui/material';
import {
  DashboardRounded,
  LocalParking,
  ConfirmationNumber,
  QrCode2,
  Map,
  PersonRounded,
  AccountBalanceWallet,
  HelpOutline,
  GridView,
  AttachMoney,
  Whatshot,
  TrendingUp,
  NotificationsActive,
  Security,
  DarkMode,
  LightMode,
  Logout,
  MenuOpen,
  Menu as MenuIcon,
  PeopleAlt,
  AdminPanelSettings,
  HourglassTop,
} from '@mui/icons-material';
import { useAuth } from '../App';

const SIDEBAR_WIDTH = 260;
const SIDEBAR_COLLAPSED = 70;

// USER navigation links
const userMainLinks = [
  { label: 'Dashboard', path: '/dashboard', icon: <DashboardRounded /> },
  { label: 'Book Slot', path: '/booking', icon: <LocalParking /> },
  { label: 'My Bookings', path: '/bookings', icon: <ConfirmationNumber /> },
  { label: 'QR Pass', path: '/qr-pass/latest', icon: <QrCode2 /> },
  { label: 'Navigate', path: '/navigate/current', icon: <Map /> },
  { label: 'Waitlist', path: '/waitlist', icon: <HourglassTop /> },
  { label: 'Wallet', path: '/wallet', icon: <AccountBalanceWallet /> },
];

const userAccountLinks = [
  { label: 'Help', path: '/help', icon: <HelpOutline /> },
  { label: 'Profile', path: '/profile', icon: <PersonRounded /> },
];

// ADMIN navigation links
const adminMainLinks = [
  { label: 'Dashboard', path: '/admin', icon: <DashboardRounded /> },
  { label: 'User Management', path: '/admin/users', icon: <PeopleAlt /> },
  { label: 'Zone Management', path: '/admin/zones', icon: <GridView /> },
  { label: 'Pricing', path: '/admin/pricing', icon: <AttachMoney /> },
  { label: 'Gate Scanner', path: '/scanner', icon: <QrCode2 /> },
  { label: 'Occupancy Heatmap', path: '/admin/heatmap', icon: <Whatshot /> },
  { label: 'Revenue & Analytics', path: '/admin/revenue', icon: <TrendingUp /> },
  { label: 'Alerts', path: '/admin/alerts', icon: <NotificationsActive /> },
  { label: 'Security', path: '/admin/security', icon: <Security /> },
];

const adminAccountLinks = [
  { label: 'Profile', path: '/profile', icon: <AdminPanelSettings /> },
];

function Sidebar({ isAdmin, onLogout, theme: themeMode, toggleTheme, collapsed, onToggleCollapse }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const muiTheme = useTheme();
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));
  const { user, userName: authName } = useAuth();

  const userEmail = user?.email || user?.username || 'user@example.com';
  const displayName = authName || (userEmail.split('@')[0]).charAt(0).toUpperCase() + userEmail.split('@')[0].slice(1);
  const avatarLetter = displayName.charAt(0);

  // Load wallet balance from API
  useEffect(() => {
    if (isAdmin) return;
    const loadWallet = async () => {
      try {
        const { default: api } = await import('../services/api');
        const res = await api.get('/users', { params: { user_id: userEmail } });
        const userData = res.data.user || res.data || {};
        setWalletBalance(Number(userData.walletBalance || userData.wallet || 0));
      } catch (e) {
        setWalletBalance(0);
      }
    };
    loadWallet();
  }, [isAdmin, userEmail]);

  const width = collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_WIDTH;

  const isActive = (path) => location.pathname === path;

  const handleNav = (path) => {
    navigate(path);
    if (isMobile) setMobileOpen(false);
  };

  const NavItem = ({ link }) => {
    const active = isActive(link.path);
    const content = (
      <Box
        onClick={() => handleNav(link.path)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: collapsed ? 0 : 2,
          py: 1,
          mx: 1,
          borderRadius: 2,
          cursor: 'pointer',
          justifyContent: collapsed ? 'center' : 'flex-start',
          backgroundColor: active
            ? themeMode === 'dark' ? 'rgba(96, 165, 250, 0.12)' : 'rgba(26, 35, 126, 0.1)'
            : 'transparent',
          color: active
            ? themeMode === 'dark' ? '#60a5fa' : '#1a237e'
            : 'text.secondary',
          transition: 'all 0.15s ease',
          '&:hover': {
            backgroundColor: active
              ? undefined
              : themeMode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)',
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', fontSize: 20, minWidth: 24 }}>
          {link.icon}
        </Box>
        {!collapsed && (
          <Typography variant="body2" fontWeight={active ? 600 : 400} noWrap>
            {link.label}
          </Typography>
        )}
      </Box>
    );

    if (collapsed) {
      return (
        <Tooltip title={link.label} placement="right" arrow key={link.label}>
          {content}
        </Tooltip>
      );
    }
    return <Box key={link.label}>{content}</Box>;
  };

  const SectionLabel = ({ label }) => {
    if (collapsed) return <Divider sx={{ my: 1, mx: 1 }} />;
    return (
      <Typography
        variant="caption"
        sx={{
          px: 3,
          py: 1,
          display: 'block',
          color: 'text.secondary',
          fontWeight: 700,
          letterSpacing: 1,
          fontSize: '0.65rem',
        }}
      >
        {label}
      </Typography>
    );
  };

  const sidebarContent = (
    <Box
      sx={{
        width: isMobile ? SIDEBAR_WIDTH : width,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: themeMode === 'dark' ? '#1a1a1a' : '#ffffff',
        borderRight: '1px solid',
        borderColor: themeMode === 'dark' ? '#333333' : 'divider',
        transition: 'width 0.2s ease',
        overflow: 'hidden',
      }}
    >
      {/* Logo */}
      <Box sx={{ px: collapsed ? 1 : 2.5, py: 2.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography
          variant="h6"
          fontWeight={700}
          color="primary.main"
          noWrap
          sx={{ cursor: 'pointer' }}
          onClick={() => handleNav(isAdmin ? '/admin' : '/dashboard')}
        >
          {collapsed ? '🅿️' : '🅿️ PARK SYNC'}
        </Typography>
        {!isMobile && (
          <IconButton size="small" onClick={onToggleCollapse} sx={{ color: 'text.secondary' }}>
            {collapsed ? <MenuIcon fontSize="small" /> : <MenuOpen fontSize="small" />}
          </IconButton>
        )}
      </Box>

      {/* Navigation */}
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1 }}>
        {isAdmin ? (
          <>
            <SectionLabel label="MANAGEMENT" />
            {adminMainLinks.map((link) => <NavItem link={link} key={link.label} />)}
          </>
        ) : (
          <>
            <SectionLabel label="MAIN" />
            {userMainLinks.map((link) => <NavItem link={link} key={link.label} />)}
          </>
        )}

        <Box sx={{ mt: 2 }} />
        <SectionLabel label="ACCOUNT" />
        {(isAdmin ? adminAccountLinks : userAccountLinks).map((link) => <NavItem link={link} key={link.label} />)}
      </Box>

      {/* Bottom section */}
      <Box sx={{ p: collapsed ? 1 : 2, borderTop: '1px solid', borderColor: themeMode === 'dark' ? '#333333' : 'divider' }}>
        {/* Theme toggle */}
        <Box
          onClick={toggleTheme}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: collapsed ? 0 : 2,
            py: 1,
            mx: collapsed ? 0 : 0,
            borderRadius: 2,
            cursor: 'pointer',
            justifyContent: collapsed ? 'center' : 'flex-start',
            '&:hover': { backgroundColor: themeMode === 'dark' ? 'rgba(80,144,211,0.08)' : 'rgba(0,0,0,0.04)' },
          }}
        >
          {themeMode === 'dark' ? <LightMode sx={{ fontSize: 20, color: 'text.secondary' }} /> : <DarkMode sx={{ fontSize: 20, color: 'text.secondary' }} />}
          {!collapsed && <Typography variant="body2" color="text.secondary">{themeMode === 'dark' ? 'Light Mode' : 'Dark Mode'}</Typography>}
        </Box>

        {/* Wallet balance (users only) */}
        {!collapsed && !isAdmin && (
          <Box sx={{ px: 2, py: 1, mx: 1, borderRadius: 2, bgcolor: 'action.hover', mb: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <AccountBalanceWallet sx={{ fontSize: 16, color: 'primary.main' }} />
              <Typography variant="caption" fontWeight={700} color="primary.main">
                ₹{walletBalance.toLocaleString()}
              </Typography>
            </Stack>
          </Box>
        )}

        {/* User info */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: collapsed ? 0 : 1, py: 1.5, justifyContent: collapsed ? 'center' : 'flex-start' }}>
          <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '0.85rem', fontWeight: 600 }}>
            {avatarLetter}
          </Avatar>
          {!collapsed && (
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap>{displayName}</Typography>
              {isAdmin && <Chip label="Admin" size="small" color="primary" sx={{ height: 18, fontSize: '0.6rem', fontWeight: 700 }} />}
            </Box>
          )}
        </Box>

        {/* Logout */}
        <Box
          onClick={() => { if (onLogout) onLogout(); navigate('/'); }}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: collapsed ? 0 : 2,
            py: 1,
            borderRadius: 2,
            cursor: 'pointer',
            justifyContent: collapsed ? 'center' : 'flex-start',
            color: 'error.main',
            '&:hover': { backgroundColor: 'rgba(244,67,54,0.08)' },
          }}
        >
          <Logout sx={{ fontSize: 20 }} />
          {!collapsed && <Typography variant="body2" fontWeight={500}>Logout</Typography>}
        </Box>
      </Box>
    </Box>
  );

  // Mobile: use Drawer
  if (isMobile) {
    return (
      <>
        {/* Mobile hamburger button (floating) */}
        <IconButton
          onClick={() => setMobileOpen(true)}
          sx={{
            position: 'fixed',
            top: 12,
            left: 12,
            zIndex: 1300,
            backgroundColor: themeMode === 'dark' ? '#16213e' : '#fff',
            border: '1px solid',
            borderColor: themeMode === 'dark' ? '#333333' : 'divider',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            '&:hover': { backgroundColor: themeMode === 'dark' ? '#1f3044' : '#f5f5f5' },
          }}
        >
          <MenuIcon />
        </IconButton>
        <Drawer
          anchor="left"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          PaperProps={{ sx: { backgroundColor: 'transparent', boxShadow: 'none' } }}
        >
          {sidebarContent}
        </Drawer>
      </>
    );
  }

  // Desktop: fixed sidebar
  return (
    <motion.div
      animate={{ width }}
      transition={{ duration: 0.2, ease: 'easeInOut' }}
      style={{ position: 'fixed', top: 0, left: 0, zIndex: 1200, height: '100vh' }}
    >
      {sidebarContent}
    </motion.div>
  );
}

export default Sidebar;
export { SIDEBAR_WIDTH, SIDEBAR_COLLAPSED };
