import {
  Box,
  Typography,
  Avatar,
  IconButton,
  Tooltip,
} from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useAuth } from '../App';
import { useLocation, useNavigate } from 'react-router-dom';
import NotificationPanel from './NotificationPanel';

// Map paths to page titles
const pageTitles = {
  '/dashboard': 'Dashboard',
  '/bookings': 'My Bookings',
  '/wallet': 'Wallet',
  '/history': 'My Bookings',
  '/waitlist': 'Waitlist Status',
  '/help': 'Help & Support',
  '/profile': 'My Profile',
  '/booking': 'Book a Slot',
  '/scanner': 'QR Scanner',
  '/admin/zones': 'Zone Management',
  '/admin/pricing': 'Pricing Configuration',
  '/admin/heatmap': 'Occupancy Heatmap',
  '/admin/revenue': 'Revenue Dashboard',
  '/admin/alerts': 'Alerts & Penalties',
  '/admin/security': 'Security Alerts',
  '/admin/users': 'User Management',
  '/admin/profile': 'Admin Profile',
  '/admin': 'Admin Dashboard',
};

// Pages where back button should NOT show (main landing pages)
const mainPages = ['/dashboard', '/admin'];

function TopBar({ themeMode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const userEmail = user?.email || user?.username || '';
  const userName = userEmail.split('@')[0];
  const avatarLetter = userName.charAt(0).toUpperCase();

  // Find matching page title — prefer exact match, then startsWith (longest path first)
  let pageTitle = 'PARK SYNC';
  const sortedPaths = Object.keys(pageTitles).sort((a, b) => b.length - a.length);
  for (const path of sortedPaths) {
    if (location.pathname === path || location.pathname.startsWith(path + '/')) {
      pageTitle = pageTitles[path];
      break;
    }
  }
  if (location.pathname.startsWith('/booking/')) pageTitle = 'Book a Slot';
  if (location.pathname.startsWith('/qr-pass/')) pageTitle = 'Parking Pass';
  if (location.pathname.startsWith('/navigate/')) pageTitle = 'Navigate to Slot';

  // Show back button on all pages except main dashboard/admin landing
  const showBack = !mainPages.includes(location.pathname);

  const handleBack = () => {
    // Try browser history first, fallback to dashboard
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate(location.pathname.startsWith('/admin') ? '/admin' : '/dashboard');
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: { xs: 2, md: 4 },
        py: 2,
        borderBottom: '1px solid',
        borderColor: themeMode === 'dark' ? '#4a4a4a' : 'divider',
        backgroundColor: themeMode === 'dark' ? 'rgba(45, 45, 45, 0.95)' : 'rgba(255,255,255,0.8)',
        backdropFilter: 'blur(12px)',
        position: 'sticky',
        top: 0,
        zIndex: 1100,
      }}
    >
      {/* Left side: Back button + Page title */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {showBack && (
          <>
            <Tooltip title="Go back">
              <IconButton
                onClick={handleBack}
                size="small"
                sx={{ color: 'text.primary' }}
                aria-label="Go back"
              >
                <ArrowBack />
              </IconButton>
            </Tooltip>
          </>
        )}
        <Typography variant="h5" fontWeight={700} sx={{ ml: { xs: showBack ? 0 : 5, md: 0 } }}>
          {pageTitle}
        </Typography>
      </Box>

      {/* Right side: Notifications + Avatar */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        {/* Notifications */}
        <NotificationPanel />

        {/* Avatar */}
        <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: '0.85rem', fontWeight: 600 }}>
          {avatarLetter}
        </Avatar>
      </Box>
    </Box>
  );
}

export default TopBar;
