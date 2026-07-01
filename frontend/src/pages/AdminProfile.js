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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
} from '@mui/material';
import {
  Save,
  Edit,
  AdminPanelSettings,
  PersonAdd,
  Logout,
  DevicesOther,
} from '@mui/icons-material';
import { useAuth } from '../App';

const roleColors = { 'Super Admin': '#e94560', Admin: '#1a237e', Security: '#ff9800', Viewer: '#a0a0b0' };

function AdminProfile() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    department: '',
  });
  const [facility, setFacility] = useState({
    name: '',
    address: '',
    weekdayOpen: '06:00',
    weekdayClose: '23:00',
    weekendOpen: '07:00',
    weekendClose: '22:00',
    contactEmail: '',
    emergencyPhone: '',
    totalZones: 0,
    totalCapacity: 0,
  });
  const [rules, setRules] = useState({
    maxDuration: 12,
    minDuration: 1,
    advanceBookingDays: 7,
    noShowTimeout: 15,
    gracePeriod: 15,
    waitlistMaxSize: 20,
    waitlistConfirmTimeout: 5,
    overstayGrace: 10,
    overstayPenaltyPerHour: 75,
  });
  const [team, setTeam] = useState([]);

  const userEmail = user?.email || user?.username || '';

  // Load admin profile from API
  useEffect(() => {
    const loadData = async () => {
      try {
        // Load admin user profile
        const userRes = await api.get('/users', { params: { user_id: userEmail } });
        const userData = userRes.data.user || userRes.data;
        if (userData) {
          setProfile({
            name: userData.name || '',
            email: userData.email || userEmail,
            phone: userData.phone || '',
            department: userData.department || '',
          });
          // Load saved facility and rules if stored
          if (userData.facility) setFacility(prev => ({ ...prev, ...userData.facility }));
          if (userData.rules) setRules(prev => ({ ...prev, ...userData.rules }));
        }

        // Load zones to get total capacity
        const zonesRes = await api.get('/zones');
        const zones = zonesRes.data.zones || [];
        const totalCapacity = zones.reduce((sum, z) => sum + (z.totalSlots || z.total_slots || 0), 0);
        setFacility(prev => ({ ...prev, totalZones: zones.length, totalCapacity }));

        // Load team members (all users with admin role or all users)
        try {
          const teamRes = await api.get('/users', { params: { user_id: 'all' } });
          const allUsers = teamRes.data.users || [];
          setTeam(allUsers.filter(u => u.role === 'admin' || u.role === 'Super Admin' || u.role === 'security'));
        } catch (e) { /* non-critical */ }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [userEmail]);

  const displayName = profile.name || userEmail.split('@')[0];
  const avatarLetters = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const handleSaveProfile = async () => {
    try {
      await api.put('/users', {
        user_id: userEmail,
        name: profile.name,
        phone: profile.phone,
        department: profile.department,
      });
      setEditing(false);
      toast.success('Profile saved successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to save profile');
    }
  };

  const handleSaveFacility = async () => {
    try {
      await api.put('/users', {
        user_id: userEmail,
        preferences: { facility },
      });
      toast.success('Facility settings saved');
    } catch (e) {
      console.error(e);
      toast.error('Failed to save facility settings');
    }
  };

  const handleSaveRules = async () => {
    try {
      await api.put('/users', {
        user_id: userEmail,
        preferences: { rules },
      });
      toast.success('System rules saved');
    } catch (e) {
      console.error(e);
      toast.error('Failed to save rules');
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Card sx={{ mb: 4 }}>
          <CardContent sx={{ p: { xs: 3, md: 4 }, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'center', sm: 'flex-start' }, gap: 3 }}>
            <Box sx={{ position: 'relative' }}>
              <Avatar sx={{ width: 80, height: 80, fontSize: '1.8rem', fontWeight: 700, bgcolor: '#e94560' }}>
                {avatarLetters}
              </Avatar>
              <Chip
                label="Admin"
                size="small"
                sx={{ position: 'absolute', bottom: -4, left: '50%', transform: 'translateX(-50%)', fontWeight: 700, fontSize: '0.6rem', bgcolor: '#e94560', color: '#fff', height: 18 }}
              />
            </Box>
            <Box sx={{ flex: 1, textAlign: { xs: 'center', sm: 'left' } }}>
              <Typography variant="h5" fontWeight={700}>{displayName}</Typography>
              <Typography variant="body2" color="text.secondary">{userEmail}</Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1, justifyContent: { xs: 'center', sm: 'flex-start' } }}>
                <Chip icon={<AdminPanelSettings sx={{ fontSize: 14 }} />} label="Parking Administrator" size="small" variant="outlined" sx={{ fontWeight: 500 }} />
                {profile.department && <Chip label={profile.department} size="small" variant="outlined" />}
              </Stack>
            </Box>
            <Button
              variant={editing ? 'contained' : 'outlined'}
              startIcon={editing ? <Save /> : <Edit />}
              onClick={() => editing ? handleSaveProfile() : setEditing(true)}
              sx={{ borderRadius: 2, textTransform: 'none' }}
            >
              {editing ? 'Save' : 'Edit'}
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
          <Tab label="Facility" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="System Rules" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Team & Access" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Security" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          {/* TAB 1: Personal Info */}
          {activeTab === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Stack spacing={3} sx={{ maxWidth: 480 }}>
                <TextField label="Full Name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} disabled={!editing} fullWidth />
                <TextField label="Email" value={userEmail} disabled fullWidth helperText="Managed by Cognito" />
                <TextField label="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} disabled={!editing} fullWidth />
                <TextField label="Department" value={profile.department} onChange={(e) => setProfile({ ...profile, department: e.target.value })} disabled={!editing} fullWidth />
                {editing && <Button variant="contained" startIcon={<Save />} onClick={handleSaveProfile} sx={{ alignSelf: 'flex-start', borderRadius: 2, textTransform: 'none' }}>Save Changes</Button>}
              </Stack>
            </motion.div>
          )}

          {/* TAB 2: Facility Settings */}
          {activeTab === 1 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Stack spacing={3} sx={{ maxWidth: 560 }}>
                <TextField label="Facility Name" value={facility.name} onChange={(e) => setFacility({ ...facility, name: e.target.value })} fullWidth />
                <TextField label="Address" value={facility.address} onChange={(e) => setFacility({ ...facility, address: e.target.value })} fullWidth multiline rows={2} />
                <Divider />
                <Typography variant="subtitle2" fontWeight={700}>Operating Hours</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6}><TextField label="Weekday Open" type="time" value={facility.weekdayOpen} onChange={(e) => setFacility({ ...facility, weekdayOpen: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} size="small" /></Grid>
                  <Grid item xs={6}><TextField label="Weekday Close" type="time" value={facility.weekdayClose} onChange={(e) => setFacility({ ...facility, weekdayClose: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} size="small" /></Grid>
                  <Grid item xs={6}><TextField label="Weekend Open" type="time" value={facility.weekendOpen} onChange={(e) => setFacility({ ...facility, weekendOpen: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} size="small" /></Grid>
                  <Grid item xs={6}><TextField label="Weekend Close" type="time" value={facility.weekendClose} onChange={(e) => setFacility({ ...facility, weekendClose: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} size="small" /></Grid>
                </Grid>
                <Divider />
                <TextField label="Contact Email" value={facility.contactEmail} onChange={(e) => setFacility({ ...facility, contactEmail: e.target.value })} fullWidth />
                <TextField label="Emergency Contact" value={facility.emergencyPhone} onChange={(e) => setFacility({ ...facility, emergencyPhone: e.target.value })} fullWidth />
                <Stack direction="row" spacing={3}>
                  <Box><Typography variant="caption" color="text.secondary">Total Zones</Typography><Typography variant="h6" fontWeight={700}>{facility.totalZones}</Typography></Box>
                  <Box><Typography variant="caption" color="text.secondary">Total Capacity</Typography><Typography variant="h6" fontWeight={700}>{facility.totalCapacity} slots</Typography></Box>
                </Stack>
                <Button variant="contained" startIcon={<Save />} onClick={handleSaveFacility} sx={{ alignSelf: 'flex-start', borderRadius: 2, textTransform: 'none' }}>Save Facility Settings</Button>
              </Stack>
            </motion.div>
          )}

          {/* TAB 3: System Rules */}
          {activeTab === 2 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Stack spacing={3} sx={{ maxWidth: 560 }}>
                <Typography variant="subtitle2" fontWeight={700}>Booking Rules</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6}><TextField label="Max Duration (hours)" type="number" value={rules.maxDuration} onChange={(e) => setRules({ ...rules, maxDuration: +e.target.value })} fullWidth size="small" /></Grid>
                  <Grid item xs={6}><TextField label="Min Duration (hours)" type="number" value={rules.minDuration} onChange={(e) => setRules({ ...rules, minDuration: +e.target.value })} fullWidth size="small" /></Grid>
                  <Grid item xs={6}><TextField label="Advance Booking (days)" type="number" value={rules.advanceBookingDays} onChange={(e) => setRules({ ...rules, advanceBookingDays: +e.target.value })} fullWidth size="small" /></Grid>
                </Grid>
                <Divider />
                <Typography variant="subtitle2" fontWeight={700}>No-Show & Grace</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6}><TextField label="No-Show Timeout (min)" type="number" value={rules.noShowTimeout} onChange={(e) => setRules({ ...rules, noShowTimeout: +e.target.value })} fullWidth size="small" helperText="Mark no-show after X min" /></Grid>
                  <Grid item xs={6}><TextField label="Entry Grace Period (min)" type="number" value={rules.gracePeriod} onChange={(e) => setRules({ ...rules, gracePeriod: +e.target.value })} fullWidth size="small" helperText="Allow early entry X min before" /></Grid>
                </Grid>
                <Divider />
                <Typography variant="subtitle2" fontWeight={700}>Overstay Rules</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6}><TextField label="Overstay Grace (min)" type="number" value={rules.overstayGrace} onChange={(e) => setRules({ ...rules, overstayGrace: +e.target.value })} fullWidth size="small" /></Grid>
                  <Grid item xs={6}><TextField label="Overstay Penalty (₹/hr)" type="number" value={rules.overstayPenaltyPerHour} onChange={(e) => setRules({ ...rules, overstayPenaltyPerHour: +e.target.value })} fullWidth size="small" /></Grid>
                </Grid>
                <Divider />
                <Typography variant="subtitle2" fontWeight={700}>Waitlist</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6}><TextField label="Max Waitlist Size" type="number" value={rules.waitlistMaxSize} onChange={(e) => setRules({ ...rules, waitlistMaxSize: +e.target.value })} fullWidth size="small" /></Grid>
                  <Grid item xs={6}><TextField label="Confirm Timeout (min)" type="number" value={rules.waitlistConfirmTimeout} onChange={(e) => setRules({ ...rules, waitlistConfirmTimeout: +e.target.value })} fullWidth size="small" helperText="Time to confirm slot" /></Grid>
                </Grid>
                <Button variant="contained" startIcon={<Save />} onClick={handleSaveRules} sx={{ alignSelf: 'flex-start', borderRadius: 2, textTransform: 'none' }}>Save Rules</Button>
              </Stack>
            </motion.div>
          )}

          {/* TAB 4: Team & Access */}
          {activeTab === 3 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="subtitle2" fontWeight={700}>Team Members</Typography>
                <Button size="small" variant="contained" startIcon={<PersonAdd />} sx={{ borderRadius: 2, textTransform: 'none' }}>Invite Admin</Button>
              </Stack>
              {team.length > 0 ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.75rem', color: 'text.secondary' } }}>
                        <TableCell>Name</TableCell>
                        <TableCell>Email</TableCell>
                        <TableCell>Role</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {team.map((member, i) => (
                        <TableRow key={member.userId || i} sx={{ '&:hover': { bgcolor: 'action.hover' } }}>
                          <TableCell><Typography variant="body2" fontWeight={500}>{member.name || 'Unnamed'}</Typography></TableCell>
                          <TableCell><Typography variant="caption">{member.email || member.userId}</Typography></TableCell>
                          <TableCell><Chip label={member.role || 'Admin'} size="small" sx={{ fontWeight: 600, fontSize: '0.65rem', bgcolor: `${roleColors[member.role] || '#1a237e'}15`, color: roleColors[member.role] || '#1a237e' }} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                  No other team members found. Invite admins to manage the system together.
                </Typography>
              )}
            </motion.div>
          )}

          {/* TAB 5: Security */}
          {activeTab === 4 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Stack spacing={4} sx={{ maxWidth: 560 }}>
                <Box>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Change Password</Typography>
                  <Stack spacing={2}>
                    <TextField label="Current Password" type="password" fullWidth size="small" />
                    <TextField label="New Password" type="password" fullWidth size="small" />
                    <TextField label="Confirm New Password" type="password" fullWidth size="small" />
                    <Button variant="contained" sx={{ alignSelf: 'flex-start', borderRadius: 2, textTransform: 'none' }}>Update Password</Button>
                  </Stack>
                </Box>

                <Divider />

                <Box>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Session Info</Typography>
                  <Typography variant="body2" color="text.secondary">
                    You are currently signed in as <strong>{userEmail}</strong>. Use the logout button in the navigation to end this session.
                  </Typography>
                </Box>
              </Stack>
            </motion.div>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}

export default AdminProfile;
