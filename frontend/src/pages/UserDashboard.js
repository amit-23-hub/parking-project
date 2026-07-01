import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  Stack,
  Avatar,
  LinearProgress,
  Collapse,
  MenuItem,
  TextField,
  ToggleButtonGroup,
  ToggleButton,
  CircularProgress,
  Alert,
  InputBase,
  Paper,
  IconButton,
} from '@mui/material';
import {
  ConfirmationNumber,
  AccountBalanceWallet,
  Stars,
  QrCodeScanner,
  History,
  LocalParking,
  GridView,
  ViewList,
  ExpandMore,
  LocationOn,
  Layers,
  CurrencyRupee,
  ArrowForward,
  Search,
  Close,
} from '@mui/icons-material';
import { useAuth } from '../App';
import { DashboardSkeleton } from '../components/LoadingSkeleton';
import api from '../services/api';

// Zone colors (assigned by index)
const zoneColors = ['#1a237e', '#0097a7', '#ff9800', '#7b1fa2', '#4caf50', '#f44336'];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getStatusInfo(available, total) {
  const p = (available / total) * 100;
  if (p > 50) return { label: 'Available', color: 'success' };
  if (p > 0) return { label: 'Almost Full', color: 'warning' };
  return { label: 'Full', color: 'error' };
}

// Animation
const stagger = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
const fadeUp = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } };

// --- Components ---

function StatCard({ icon, label, value, borderColor }) {
  return (
    <motion.div variants={fadeUp}>
      <Card sx={{ borderLeft: `3px solid ${borderColor}`, height: '100%' }}>
        <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 2.5, px: 2.5 }}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem', mb: 0.3 }}>{label}</Typography>
            <Typography variant="h5" fontWeight={700} sx={{ lineHeight: 1.2 }}>{value}</Typography>
          </Box>
          <Box sx={{ color: borderColor, opacity: 0.7 }}>{icon}</Box>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function ZoneCard({ zone, expanded, onToggle }) {
  const navigate = useNavigate();
  const occupancyPercent = Math.round(((zone.total - zone.available) / zone.total) * 100);
  const statusInfo = getStatusInfo(zone.available, zone.total);
  const initial = zone.name.split(' ')[1]?.charAt(0) || 'Z';

  return (
    <motion.div variants={fadeUp} style={{ height: '100%', width: '100%' }}>
      <Card
        onClick={onToggle}
        sx={{
          cursor: 'pointer',
          height: '100%',
          border: '1px solid',
          borderColor: expanded ? 'primary.main' : 'divider',
          transition: 'border-color 0.2s, box-shadow 0.2s',
          '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' },
        }}
      >
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          {/* Collapsed */}
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar sx={{ bgcolor: zone.color, width: 36, height: 36, fontSize: '0.9rem', fontWeight: 700 }}>{initial}</Avatar>
              <Box>
                <Typography variant="body2" fontWeight={700}>{zone.name}</Typography>
                <Typography variant="caption" color="text.secondary">{zone.floor}</Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                label={zone.available > 0 ? `${zone.available} free` : 'Full'}
                size="small"
                color={statusInfo.color}
                sx={{ fontWeight: 600, fontSize: '0.65rem', height: 22 }}
              />
              <ExpandMore sx={{ fontSize: 20, color: 'text.secondary', transition: '0.3s', transform: expanded ? 'rotate(180deg)' : 'none' }} />
            </Stack>
          </Stack>

          {/* Expanded */}
          <Collapse in={expanded} timeout={300}>
            <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }} onClick={e => e.stopPropagation()}>
              <Stack direction="row" spacing={3} sx={{ mb: 1.5 }}>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <LocationOn sx={{ fontSize: 14, color: 'text.secondary' }} />
                  <Typography variant="caption" color="text.secondary">{zone.location}</Typography>
                </Stack>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Layers sx={{ fontSize: 14, color: 'text.secondary' }} />
                  <Typography variant="caption" color="text.secondary">{zone.floor}</Typography>
                </Stack>
              </Stack>

              <Box sx={{ mb: 2 }}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">{zone.total - zone.available}/{zone.total} occupied</Typography>
                  <Typography variant="caption" fontWeight={700}>{occupancyPercent}%</Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={occupancyPercent}
                  sx={{ height: 5, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 3 } }}
                />
              </Box>

              <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                <Chip icon={<CurrencyRupee sx={{ fontSize: 12 }} />} label={`Peak ₹${zone.peakRate}/hr`} size="small" variant="outlined" sx={{ fontSize: '0.65rem' }} />
                <Chip icon={<CurrencyRupee sx={{ fontSize: 12 }} />} label={`Off ₹${zone.offPeakRate}/hr`} size="small" variant="outlined" sx={{ fontSize: '0.65rem' }} />
              </Stack>

              <Stack direction="row" spacing={1}>
                {zone.available > 0 ? (
                  <Button variant="contained" size="small" onClick={() => navigate(`/booking/${zone.zoneId}`)} sx={{ borderRadius: 2, flex: 1, textTransform: 'none' }}>Book Now</Button>
                ) : (
                  <Button variant="contained" color="warning" size="small" onClick={() => navigate(`/waitlist?zone=${zone.zoneId}`)} sx={{ borderRadius: 2, flex: 1, textTransform: 'none' }}>Join Waitlist</Button>
                )}
                <Button variant="outlined" size="small" onClick={() => navigate(`/booking/${zone.zoneId}`)} sx={{ borderRadius: 2, textTransform: 'none' }}>View Slots</Button>
              </Stack>
            </Box>
          </Collapse>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// --- Main Dashboard ---

function UserDashboard() {
  const navigate = useNavigate();
  const { user, userName: authName } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [zones, setZones] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [expandedZone, setExpandedZone] = useState(null);
  const [viewMode, setViewMode] = useState('grid');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState([]);

  const userEmail = user?.email || user?.username || '';
  const [displayName, setDisplayName] = useState(authName || '');
  const [walletBalance, setWalletBalance] = useState(0);
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  useEffect(() => { loadData(); }, []);

  // Update displayName when authName becomes available (e.g., after async Cognito fetch)
  useEffect(() => {
    if (authName) setDisplayName(authName);
  }, [authName]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [zonesRes, bookingsRes, pricingRes] = await Promise.all([
        api.get('/zones'),
        api.get('/bookings', { params: { user_id: userEmail } }),
        api.get('/pricing').catch(() => ({ data: { pricing: [] } })),
      ]);

      // Build pricing map for peak rates
      const pricingMap = {};
      (pricingRes.data.pricing || []).forEach(p => {
        if (p.zoneId && !p.zoneId.startsWith('_system')) {
          pricingMap[p.zoneId] = p;
        }
      });

      setZones((zonesRes.data.zones || []).map((z, i) => {
        const rate = z.hourlyRate || z.hourly_rate || 30;
        const pricing = pricingMap[z.zoneId] || {};
        const peakRate = pricing.peakRate !== undefined ? Number(pricing.peakRate) : Math.round(rate * 1.5);
        const normalRate = pricing.normalRate !== undefined ? Number(pricing.normalRate) : rate;
        return {
          ...z,
          name: z.zoneName || z.zone_name || `Zone ${z.zoneId}`,
          total: z.totalSlots || z.total_slots || 0,
          available: z.availableSlots || z.available_slots || 0,
          peakRate,
          offPeakRate: normalRate,
          color: zoneColors[i % zoneColors.length],
        };
      }).sort((a, b) => a.name.localeCompare(b.name)));
      setBookings(bookingsRes.data.bookings || []);

      // Load wallet separately (don't let it break the page)
      try {
        const userRes = await api.get('/users', { params: { user_id: userEmail } });
        const userData = userRes.data.user || userRes.data || {};
        setWalletBalance(userData.walletBalance || userData.wallet || 0);
        // Always use name from backend DB (most up-to-date, saved from profile)
        if (userData.name) {
          setDisplayName(userData.name);
        }
      } catch (e) {
        setWalletBalance(0);
      }

      // Load notifications (only alerts specifically targeted at this user)
      try {
        const notifRes = await api.get('/security', { params: { user_id: userEmail } });
        const alerts = (notifRes.data.alerts || [])
          .filter(a => a.targetUser === userEmail) // Only show alerts explicitly targeted at this user
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          .slice(0, 5);
        setNotifications(alerts);
      } catch (e) {
        // Non-critical — new users won't have any notifications
        setNotifications([]);
      }
    } catch (err) {
      setError('Failed to load data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const activeBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'active' || b.status === 'checked-in');

  const filteredZones = zones.filter(z => {
    const matchesFilter = zoneFilter === 'all' || (zoneFilter === 'available' ? z.available > 0 : z.available === 0);
    const matchesSearch = !searchQuery.trim() || z.name.toLowerCase().includes(searchQuery.toLowerCase()) || (z.floor || '').toLowerCase().includes(searchQuery.toLowerCase()) || (z.location || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  if (loading) return <DashboardSkeleton />;
  if (error) return (
    <Box sx={{ maxWidth: 600, mx: 'auto', p: 4, textAlign: 'center' }}>
      <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
      <Button variant="outlined" onClick={loadData}>Retry</Button>
    </Box>
  );

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>

      {/* 1. Welcome + Quick Actions */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} sx={{ mb: 4 }} spacing={2}>
          <Box>
            <Typography variant="h5" fontWeight={700}>{getGreeting()}, {displayName || (userEmail.split('@')[0]).charAt(0).toUpperCase() + userEmail.split('@')[0].slice(1)} 👋</Typography>
            <Typography variant="body2" color="text.secondary">{today}</Typography>
          </Box>
        </Stack>
      </motion.div>

      {/* 2. Stats Row */}
      <motion.div variants={stagger} initial="hidden" animate="show">
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={6} md={3}>
            <StatCard icon={<ConfirmationNumber sx={{ fontSize: 28 }} />} label="Active Bookings" value={String(activeBookings.length)} borderColor="#1a237e" />
          </Grid>
          <Grid item xs={6} md={3}>
            <StatCard icon={<AccountBalanceWallet sx={{ fontSize: 28 }} />} label="Wallet Balance" value={`₹${walletBalance.toLocaleString()}`} borderColor="#4caf50" />
          </Grid>
          <Grid item xs={6} md={3}>
            <StatCard icon={<LocalParking sx={{ fontSize: 28 }} />} label="Available Zones" value={String(zones.filter(z => z.available > 0).length)} borderColor="#f5a623" />
          </Grid>
          <Grid item xs={6} md={3}>
            <StatCard icon={<Stars sx={{ fontSize: 28 }} />} label="Total Bookings" value={String(bookings.length)} borderColor="#8b5cf6" />
          </Grid>
        </Grid>
      </motion.div>

      {/* Notifications from Admin */}
      {notifications.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <Card sx={{ mb: 3, border: '1px solid', borderColor: 'warning.main', bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,152,0,0.06)' : 'rgba(255,152,0,0.04)' }}>
            <CardContent sx={{ py: 2, px: 2.5, '&:last-child': { pb: 2 } }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>📢 Notifications</Typography>
              <Stack spacing={1}>
                {notifications.map((n, i) => (
                  <Stack key={n.alertId || i} direction="row" spacing={1} alignItems="flex-start">
                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: n.status === 'Open' ? 'warning.main' : 'success.main', mt: 0.8, flexShrink: 0 }} />
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
                        <strong>{n.type || 'Alert'}:</strong> {n.description || 'No details'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {n.status} · {n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Active Booking Banner */}
      {activeBookings.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card sx={{ mb: 4, border: '1px solid', borderColor: 'success.main', bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(0,201,167,0.06)' : 'rgba(76,175,80,0.04)' }}>
            <CardContent sx={{ py: 1.8, px: 2.5, '&:last-child': { pb: 1.8 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main', animation: 'pulse 1.5s infinite' }} />
                  <Typography variant="body2" fontWeight={600}>
                  Active booking: {activeBookings[0].zoneName || activeBookings[0].zone_name || zones.find(z => z.zoneId === activeBookings[0].zoneId)?.name || activeBookings[0].zoneId}, Slot #{activeBookings[0].slotNumber || activeBookings[0].slot || '-'}
                  </Typography>
                </Stack>
                <Button size="small" variant="outlined" color="success" endIcon={<ArrowForward sx={{ fontSize: 14 }} />} onClick={() => navigate(`/qr-pass/${activeBookings[0].bookingId}`)} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
                  View Pass
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* 3. Zones Section */}
      <Box id="zones-section" sx={{ mb: 5 }}>
        {/* Search Bar */}
        <Paper sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1, borderRadius: 3, border: '1px solid', borderColor: 'divider', mb: 2.5 }}>
          <Search sx={{ color: 'text.secondary', mr: 1 }} />
          <InputBase
            fullWidth
            placeholder="Search zones by name, floor, or location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ fontSize: '0.9rem' }}
          />
          {searchQuery && (
            <IconButton size="small" onClick={() => setSearchQuery('')}>
              <Close fontSize="small" />
            </IconButton>
          )}
        </Paper>

        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
          <Typography variant="h6" fontWeight={700}>Parking Zones</Typography>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <TextField
              select
              size="small"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              sx={{ minWidth: 110, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="available">Available</MenuItem>
              <MenuItem value="full">Full</MenuItem>
            </TextField>
            <ToggleButtonGroup value={viewMode} exclusive onChange={(_, v) => v && setViewMode(v)} size="small">
              <ToggleButton value="grid" sx={{ px: 1 }}><GridView fontSize="small" /></ToggleButton>
              <ToggleButton value="list" sx={{ px: 1 }}><ViewList fontSize="small" /></ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>

        <motion.div variants={stagger} initial="hidden" animate="show">
          <Grid container spacing={1.5}>
            {filteredZones.length > 0 ? filteredZones.map((zone) => (
              <Grid item xs={12} sm={viewMode === 'grid' ? 6 : 12} md={viewMode === 'grid' ? 4 : 12} key={zone.zoneId} sx={{ display: 'flex' }}>
                <ZoneCard
                  zone={zone}
                  expanded={expandedZone === zone.zoneId}
                  onToggle={() => setExpandedZone(expandedZone === zone.zoneId ? null : zone.zoneId)}
                />
              </Grid>
            )) : (
              <Grid item xs={12}>
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    {searchQuery ? `No zones matching "${searchQuery}"` : 'No zones found'}
                  </Typography>
                </Box>
              </Grid>
            )}
          </Grid>
        </motion.div>
      </Box>

      {/* 4. Recent Activity */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={700}>Recent Activity</Typography>
              <Button size="small" endIcon={<ArrowForward sx={{ fontSize: 14 }} />} onClick={() => navigate('/history')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>View All</Button>
            </Stack>
            <Stack spacing={1.5}>
              {bookings.length > 0 ? bookings.slice(0, 5).map((item) => {
                const zoneName = item.zoneName || item.zone_name || zones.find(z => z.zoneId === item.zoneId)?.name || item.zoneId || 'Zone';
                return (
                  <Stack key={item.bookingId} direction="row" spacing={1.5} alignItems="center">
                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: item.status === 'completed' ? '#4caf50' : item.status === 'cancelled' ? '#f44336' : '#1a237e', flexShrink: 0 }} />
                    <Typography variant="body2" sx={{ flex: 1 }}>{item.status === 'cancelled' ? 'Cancelled' : item.status === 'completed' ? 'Completed' : 'Booked'} — {zoneName}, Slot #{item.slotNumber || item.slot || '-'}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}</Typography>
                  </Stack>
                );
              }) : (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                  No activity yet. Book your first parking slot to see activity here.
                </Typography>
              )}
            </Stack>
          </CardContent>
        </Card>
      </motion.div>
    </Box>
  );
}

export default UserDashboard;
