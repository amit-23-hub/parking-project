import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  TextField,
  Avatar,
  Tabs,
  Tab,
  Stack,
  Grid,
  Chip,
  Divider,
  MenuItem,
  Switch,
  FormControlLabel,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Edit,
  Save,
  AccountBalanceWallet,
  Add,
  DirectionsCar,
  TwoWheeler,
  BarChart,
  ElectricCar,
} from '@mui/icons-material';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '../App';

// Default profile data (used as initial state before API loads)
const defaultProfile = {
  name: '',
  email: '',
  phone: '',
  memberSince: '',
  vehicles: [],
  parkingPreference: 'car',
};

const defaultWallet = {
  balance: 0,
  transactions: [],
};

const defaultStats = {
  totalBookings: 0,
  completed: 0,
  cancelled: 0,
  noShows: 0,
  bookingSpent: 0,
  penaltySpent: 0,
  totalSpent: 0,
  avgDuration: 0,
  favoriteZone: '-',
  zoneDistribution: [],
};

function Profile() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState(defaultProfile);
  const [wallet, setWallet] = useState(defaultWallet);
  const [stats, setStats] = useState(defaultStats);
  const [loading, setLoading] = useState(true);
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [newVehicle, setNewVehicle] = useState({ number: '', type: 'Car', brand: '', model: '', color: '' });
  const [preferences, setPreferences] = useState({
    preferredZone: '',
    preferredFloor: '',
    emailBookingConfirm: true,
    emailReminders: true,
    emailOffers: false,
  });

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await api.get('/users', { params: { user_id: user?.email || user?.username } });
        const userData = res.data.user || res.data;
        if (userData) {
          setProfile({
            name: userData.name || '',
            email: userData.email || user?.email || '',
            phone: userData.phone || '',
            memberSince: userData.memberSince || userData.joined || userData.created_at || '',
            vehicles: userData.vehicles || [],
            parkingPreference: userData.parkingPreference || 'car',
          });
          if (userData.walletBalance !== undefined || userData.wallet !== undefined) {
            setWallet({ balance: userData.walletBalance || userData.wallet || 0, transactions: userData.transactions || [] });
          }
          if (userData.preferences) {
            setPreferences(prev => ({ ...prev, ...userData.preferences }));
          }
        }

        // Fetch real bookings to calculate stats
        try {
          const bookingsRes = await api.get('/bookings', { params: { user_id: user?.email || user?.username } });
          const bookings = bookingsRes.data.bookings || [];

          const completed = bookings.filter(b => b.status === 'completed').length;
          const cancelled = bookings.filter(b => b.status === 'cancelled').length;
          const noShows = bookings.filter(b => b.status === 'no-show').length;
          const bookingSpent = bookings.reduce((sum, b) => sum + Number(b.amount || b.cost || 0), 0);
          const penaltySpent = bookings.reduce((sum, b) => sum + Number(b.overstayPenalty || 0) + Number(b.noshowPenalty || b.noshowCharge || 0), 0);
          const totalSpent = bookingSpent + penaltySpent;
          const completedBookings = bookings.filter(b => b.status === 'completed' && b.actualMinutes);
          const avgDuration = completedBookings.length > 0
            ? Math.round(completedBookings.reduce((sum, b) => sum + Number(b.actualMinutes || 0), 0) / completedBookings.length / 60 * 10) / 10
            : 0;

          // Find favorite zone
          const zoneCounts = {};
          bookings.forEach(b => {
            const zone = b.zoneName || b.zone_name || b.zoneId || 'Unknown';
            zoneCounts[zone] = (zoneCounts[zone] || 0) + 1;
          });
          const favoriteZone = Object.keys(zoneCounts).length > 0
            ? Object.entries(zoneCounts).sort((a, b) => b[1] - a[1])[0][0]
            : '-';

          // Zone distribution for pie chart
          const colors = ['#1a237e', '#0097a7', '#ff9800', '#7b1fa2', '#4caf50', '#f44336'];
          const zoneDistribution = Object.entries(zoneCounts).map(([name, value], i) => ({
            name, value, color: colors[i % colors.length],
          }));

          setStats({
            totalBookings: bookings.length,
            completed,
            cancelled,
            noShows,
            bookingSpent: Math.round(bookingSpent),
            penaltySpent: Math.round(penaltySpent),
            totalSpent: Math.round(totalSpent),
            avgDuration,
            favoriteZone,
            zoneDistribution,
          });
        } catch (e) {
          // Non-critical — stats stay at default
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [user]);

  const userEmail = user?.email || user?.username || profile.email;
  const displayName = profile.name || userEmail.split('@')[0];
  const avatarLetters = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const handleSaveProfile = async () => {
    try {
      const phoneToSave = profile.phone ? (profile.phone.startsWith('+91') ? profile.phone : `+91${profile.phone.replace(/\s/g, '')}`) : '';
      await api.put('/users', {
        user_id: userEmail,
        name: profile.name,
        phone: phoneToSave,
        vehicles: profile.vehicles,
        parkingPreference: profile.parkingPreference,
      });
      setEditing(false);
      toast.success('Profile updated successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to save profile. Please try again.');
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      {/* Profile Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Card sx={{ mb: 4, overflow: 'visible' }}>
          <CardContent sx={{ p: { xs: 3, md: 4 }, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'center', sm: 'flex-start' }, gap: 3 }}>
            <Avatar
              sx={{
                width: 90,
                height: 90,
                fontSize: '2rem',
                fontWeight: 700,
                bgcolor: 'primary.main',
              }}
            >
              {avatarLetters}
            </Avatar>
            <Box sx={{ flex: 1, textAlign: { xs: 'center', sm: 'left' } }}>
              <Typography variant="h4" fontWeight={700}>{displayName}</Typography>
              <Typography variant="body1" color="text.secondary">{userEmail}</Typography>
              <Chip
                label={`Member since ${new Date(profile.memberSince).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`}
                size="small"
                variant="outlined"
                sx={{ mt: 1, fontWeight: 500 }}
              />
            </Box>
            <Button
              variant={editing ? 'contained' : 'outlined'}
              startIcon={editing ? <Save /> : <Edit />}
              onClick={() => editing ? handleSaveProfile() : setEditing(true)}
              sx={{ borderRadius: 2 }}
            >
              {editing ? 'Save' : 'Edit Profile'}
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* Tabs */}
      <Card>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 2 }}
        >
          <Tab label="Personal Info" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Wallet" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Booking Stats" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Preferences" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          {/* TAB 1: Personal Info */}
          {activeTab === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Stack spacing={3} sx={{ maxWidth: 500 }}>
                <TextField
                  label="Full Name"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  disabled={!editing}
                  fullWidth
                />
                <TextField label="Email" value={userEmail} disabled fullWidth helperText="Managed by Cognito" />
                <TextField
                  label="Phone Number"
                  value={profile.phone ? profile.phone.replace(/^\+91/, '') : ''}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value.replace(/^\+91/, '') })}
                  disabled={!editing}
                  fullWidth
                  InputProps={{ startAdornment: <Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>+91</Typography> }}
                />

                <Divider sx={{ my: 1 }} />
                <Typography variant="subtitle2" fontWeight={700}>Vehicles</Typography>

                {/* Vehicle list */}
                {profile.vehicles.map((v, i) => (
                  <Card key={v.id} variant="outlined" sx={{ p: 2, borderRadius: 2, border: v.isPrimary ? '2px solid' : '1px solid', borderColor: v.isPrimary ? 'primary.main' : 'divider' }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        {v.type === 'Bike' || v.type === 'Electric Bike' ? <TwoWheeler sx={{ color: 'primary.main' }} /> : <DirectionsCar sx={{ color: 'primary.main' }} />}
                        <Box>
                          <Typography variant="body2" fontWeight={700}>{v.number}</Typography>
                          <Typography variant="caption" color="text.secondary">{v.type} · {v.brand} {v.model} · {v.color}</Typography>
                        </Box>
                      </Stack>
                      <Stack direction="row" spacing={1} alignItems="center">
                        {v.isPrimary ? (
                          <Chip label="Primary" size="small" color="primary" sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }} />
                        ) : (
                          <>
                            {editing && <Button size="small" onClick={() => { setProfile(prev => ({ ...prev, vehicles: prev.vehicles.map(veh => ({ ...veh, isPrimary: veh.id === v.id })) })); }} sx={{ textTransform: 'none', fontSize: '0.7rem' }}>Set Primary</Button>}
                            {editing && <Button size="small" color="error" onClick={() => { setProfile(prev => ({ ...prev, vehicles: prev.vehicles.filter(veh => veh.id !== v.id) })); }} sx={{ textTransform: 'none', fontSize: '0.7rem' }}>Remove</Button>}
                          </>
                        )}
                      </Stack>
                    </Stack>
                    {(v.type === 'Bike' || v.type === 'Electric Bike') && (
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>🏍️ Bike parking available in Zone B and Zone D</Typography>
                    )}
                  </Card>
                ))}

                {/* Add vehicle button */}
                {editing && profile.vehicles.length < 3 && (
                  <Button
                    variant="outlined"
                    startIcon={<Add />}
                    onClick={() => setShowAddVehicle(true)}
                    sx={{ borderRadius: 2, textTransform: 'none', alignSelf: 'flex-start' }}
                  >
                    Add Vehicle ({profile.vehicles.length}/3)
                  </Button>
                )}

                <Divider sx={{ my: 1 }} />
                <Typography variant="subtitle2" fontWeight={700}>Parking Preference</Typography>
                <TextField
                  label="Preferred Parking Type"
                  select
                  value={profile.parkingPreference}
                  onChange={(e) => setProfile({ ...profile, parkingPreference: e.target.value })}
                  disabled={!editing}
                  fullWidth
                >
                  <MenuItem value="car">🚗 Car Parking (Regular)</MenuItem>
                  <MenuItem value="bike">🏍️ Bike Parking (Smaller, cheaper)</MenuItem>
                  <MenuItem value="ev">⚡ EV Charging Slot</MenuItem>
                  <MenuItem value="premium">🅿️ Premium/Covered Parking</MenuItem>
                </TextField>

                {editing && (
                  <Button variant="contained" startIcon={<Save />} onClick={handleSaveProfile} sx={{ alignSelf: 'flex-start', borderRadius: 2, textTransform: 'none' }}>
                    Save Changes
                  </Button>
                )}
              </Stack>
            </motion.div>
          )}

          {/* TAB 2: Wallet */}
          {activeTab === 1 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {/* Balance */}
              <Card variant="outlined" sx={{ p: 3, mb: 3, textAlign: 'center', borderRadius: 3 }}>
                <AccountBalanceWallet sx={{ fontSize: 40, color: 'primary.main', mb: 1 }} />
                <Typography variant="h3" fontWeight={700} color="primary.main">
                  ₹{wallet.balance.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">Current Balance</Typography>
              </Card>

              {/* Transaction history */}
              <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5 }}>Transaction History</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.75rem', color: 'text.secondary' } }}>
                      <TableCell>Date</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell align="right">Amount</TableCell>
                      <TableCell align="right">Balance</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {wallet.transactions.map((tx) => (
                      <TableRow key={tx.id} sx={{ '&:nth-of-type(even)': { bgcolor: 'action.hover' } }}>
                        <TableCell><Typography variant="caption">{tx.date}</Typography></TableCell>
                        <TableCell><Typography variant="body2">{tx.description}</Typography></TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" fontWeight={600} color={tx.amount > 0 ? 'success.main' : 'error.main'}>
                            {tx.amount > 0 ? '+' : ''}₹{Math.abs(tx.amount)}
                          </Typography>
                        </TableCell>
                        <TableCell align="right"><Typography variant="body2">₹{tx.balance}</Typography></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </motion.div>
          )}

          {/* TAB 3: Booking Stats */}
          {activeTab === 2 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Total Bookings" value={stats.totalBookings} color="#1a237e" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Completed" value={stats.completed} color="#4caf50" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Cancelled" value={stats.cancelled} color="#ff9800" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="No-Shows" value={stats.noShows} color="#f44336" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Booking Spent" value={`₹${stats.bookingSpent.toLocaleString()}`} color="#7b1fa2" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Penalties Paid" value={`₹${stats.penaltySpent.toLocaleString()}`} color="#f44336" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Total Spent" value={`₹${stats.totalSpent.toLocaleString()}`} color="#1a237e" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Avg Duration" value={`${stats.avgDuration}h`} color="#0097a7" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <StatBox label="Favorite Zone" value={stats.favoriteZone} color="#1a237e" />
                </Grid>
              </Grid>

              {/* Pie chart */}
              <Card variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                  <BarChart sx={{ color: 'primary.main' }} />
                  <Typography variant="subtitle2" fontWeight={700}>Bookings by Zone</Typography>
                </Stack>
                <Box sx={{ height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.zoneDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {stats.zoneDistribution.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value, name) => [`${value} bookings`, name]} />
                    </PieChart>
                  </ResponsiveContainer>
                </Box>
                <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap">
                  {stats.zoneDistribution.map((z) => (
                    <Stack key={z.name} direction="row" spacing={0.5} alignItems="center">
                      <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: z.color }} />
                      <Typography variant="caption">{z.name} ({z.value})</Typography>
                    </Stack>
                  ))}
                </Stack>
              </Card>
            </motion.div>
          )}

          {/* TAB 4: Preferences */}
          {activeTab === 3 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Stack spacing={3} sx={{ maxWidth: 500 }}>
                <TextField
                  label="Preferred Zone"
                  select
                  value={preferences.preferredZone}
                  onChange={(e) => setPreferences({ ...preferences, preferredZone: e.target.value })}
                  fullWidth
                  displayEmpty
                >
                  <MenuItem value="" disabled>Select a zone</MenuItem>
                  {['Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E'].map((z) => (
                    <MenuItem key={z} value={z}>{z}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Preferred Floor"
                  select
                  value={preferences.preferredFloor}
                  onChange={(e) => setPreferences({ ...preferences, preferredFloor: e.target.value })}
                  fullWidth
                  displayEmpty
                >
                  <MenuItem value="" disabled>Select a floor</MenuItem>
                  {['Ground', 'Floor 1', 'Floor 2', 'Floor 3', 'Basement'].map((f) => (
                    <MenuItem key={f} value={f}>{f}</MenuItem>
                  ))}
                </TextField>

                <Divider />
                <Typography variant="subtitle2" fontWeight={700}>Email Notifications</Typography>

                <FormControlLabel
                  control={<Switch checked={preferences.emailBookingConfirm} onChange={(e) => setPreferences({ ...preferences, emailBookingConfirm: e.target.checked })} />}
                  label="Booking confirmations"
                />
                <FormControlLabel
                  control={<Switch checked={preferences.emailReminders} onChange={(e) => setPreferences({ ...preferences, emailReminders: e.target.checked })} />}
                  label="Booking reminders (30 min before)"
                />
                <FormControlLabel
                  control={<Switch checked={preferences.emailOffers} onChange={(e) => setPreferences({ ...preferences, emailOffers: e.target.checked })} />}
                  label="Promotional offers & discounts"
                />

                <Button
                  variant="contained"
                  startIcon={<Save />}
                  onClick={async () => {
                    try {
                      await api.put('/users', {
                        user_id: userEmail,
                        preferences,
                      });
                      toast.success('Preferences saved');
                    } catch (e) {
                      console.error(e);
                      toast.error('Failed to save preferences');
                    }
                  }}
                  sx={{ alignSelf: 'flex-start', borderRadius: 2 }}
                >
                  Save Preferences
                </Button>
              </Stack>
            </motion.div>
          )}
        </CardContent>
      </Card>

      {/* Add Vehicle Dialog */}
      <Dialog open={showAddVehicle} onClose={() => setShowAddVehicle(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Add Vehicle</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Vehicle Type" select value={newVehicle.type} onChange={(e) => setNewVehicle({ ...newVehicle, type: e.target.value })} fullWidth size="small">
              <MenuItem value="Car">🚗 Car</MenuItem>
              <MenuItem value="Bike">🏍️ Bike / Motorcycle</MenuItem>
              <MenuItem value="SUV">🚙 SUV</MenuItem>
              <MenuItem value="Electric Car">⚡ Electric Vehicle (Car)</MenuItem>
              <MenuItem value="Electric Bike">⚡ Electric Bike</MenuItem>
            </TextField>
            <TextField label="Vehicle Number" value={newVehicle.number} onChange={(e) => setNewVehicle({ ...newVehicle, number: e.target.value })} fullWidth size="small" placeholder={newVehicle.type === 'Bike' || newVehicle.type === 'Electric Bike' ? 'MH 12 CD 5678' : 'MH 12 AB 1234'} />
            <Stack direction="row" spacing={2}>
              <TextField label="Brand" value={newVehicle.brand} onChange={(e) => setNewVehicle({ ...newVehicle, brand: e.target.value })} fullWidth size="small" placeholder="e.g., Honda, Toyota, Hyundai" />
              <TextField label="Model" value={newVehicle.model} onChange={(e) => setNewVehicle({ ...newVehicle, model: e.target.value })} fullWidth size="small" placeholder="e.g., Civic, Creta, Swift" />
            </Stack>
            <TextField label="Color" value={newVehicle.color} onChange={(e) => setNewVehicle({ ...newVehicle, color: e.target.value })} fullWidth size="small" placeholder="e.g., White" />
            {(newVehicle.type === 'Bike' || newVehicle.type === 'Electric Bike') && (
              <Typography variant="caption" color="text.secondary">🏍️ Bike parking available in Zone B and Zone D at reduced rates</Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setShowAddVehicle(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button variant="contained" onClick={() => {
            if (!newVehicle.number.trim()) { toast.error('Vehicle number is required'); return; }
            setProfile(prev => ({ ...prev, vehicles: [...prev.vehicles, { ...newVehicle, id: `v${Date.now()}`, isPrimary: false }] }));
            setShowAddVehicle(false);
            setNewVehicle({ number: '', type: 'Car', brand: '', model: '', color: '' });
            toast.success('Vehicle added');
          }} sx={{ borderRadius: 2, textTransform: 'none' }}>Add Vehicle</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function StatBox({ label, value, color }) {
  return (
    <Card variant="outlined" sx={{ p: 2, textAlign: 'center', borderRadius: 2, borderLeft: `3px solid ${color}` }}>
      <Typography variant="h6" fontWeight={700} color={color}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
    </Card>
  );
}

export default Profile;
