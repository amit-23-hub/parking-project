import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  Chip,
  Stack,
  TextField,
  MenuItem,
  InputAdornment,
  Avatar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Divider,
} from '@mui/material';
import {
  Search,
  Close,
  Email,
  Add,
  RemoveCircle,
  Visibility,
  Notifications,
  History,
} from '@mui/icons-material';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

function AdminUserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userBookings, setUserBookings] = useState([]);
  const [emailDialog, setEmailDialog] = useState(false);
  const [creditsDialog, setCreditsDialog] = useState(false);
  const [penaltyDialog, setPenaltyDialog] = useState(false);
  const [emailData, setEmailData] = useState({ subject: '', message: '' });
  const [creditsAmount, setCreditsAmount] = useState('');
  const [creditsReason, setCreditsReason] = useState('Bonus');
  const rowsPerPage = 7;

  useEffect(() => { loadUsers(); }, []);

  // Load bookings for selected user
  useEffect(() => {
    if (!selectedUser) { setUserBookings([]); return; }
    const loadUserBookings = async () => {
      try {
        const userId = selectedUser.email || selectedUser.userId || selectedUser.id;
        const res = await api.get('/bookings', { params: { user_id: userId } });
        setUserBookings((res.data.bookings || []).slice(0, 5).map(b => ({
          id: b.bookingId,
          date: b.startTime ? new Date(b.startTime).toLocaleDateString('en-IN') : '-',
          zone: b.zoneName || b.zone_name || b.zoneId || 'Zone',
          slot: b.slotNumber || b.slot || '-',
          time: b.startTime && b.endTime ? `${new Date(b.startTime).toLocaleTimeString('en-IN', {hour:'2-digit',minute:'2-digit'})}–${new Date(b.endTime).toLocaleTimeString('en-IN', {hour:'2-digit',minute:'2-digit'})}` : '-',
          amount: Number(b.amount || b.cost || 0),
          status: b.status === 'confirmed' ? 'Active' : b.status === 'checked-in' ? 'Active' : b.status === 'completed' ? 'Completed' : b.status === 'no-show' ? 'No-show' : b.status === 'cancelled' ? 'Cancelled' : b.status,
        })));
      } catch (e) {
        setUserBookings([]);
      }
    };
    loadUserBookings();
  }, [selectedUser]);

  const loadUsers = async () => {
    try {
      const res = await api.get('/users', { params: { user_id: 'all' } });
      const rawUsers = res.data.users || (res.data.user ? [res.data.user] : []);
      // Map DynamoDB fields to display fields
      const mapped = rawUsers.map(u => ({
        ...u,
        id: u.userId,
        name: u.name || u.userId || 'Unknown',
        email: u.email || u.userId || '',
        vehicle: u.vehicle || (u.vehicles && u.vehicles.length > 0 ? (typeof u.vehicles[0] === 'string' ? u.vehicles[0] : u.vehicles[0].number || u.vehicles[0].type || '-') : '-'),
        status: u.status || 'Active',
        booking: u.currentBooking || 'None',
        totalBookings: Number(u.totalBookings || 0),
        totalSpent: Number(u.totalSpent || 0),
        wallet: Number(u.walletBalance || u.wallet || 0),
        penalties: u.penalties || [],
        phone: u.phone || '-',
      }));
      setUsers(mapped);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const filtered = users.filter(u => {
    const q = searchQuery.toLowerCase();
    const vehicleStr = typeof u.vehicle === 'string' ? u.vehicle : '';
    const matchesSearch = !q || (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q) || vehicleStr.toLowerCase().replace(/\s/g, '').includes(q.replace(/\s/g, ''));
    const matchesStatus = statusFilter === 'all' || (u.status || '').toLowerCase() === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalUsers = users.length;
  const activeToday = users.filter(u => u.booking && u.booking !== 'None').length;
  const newThisWeek = users.filter(u => {
    if (!u.joined) return false;
    const joined = new Date(u.joined);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return joined >= weekAgo;
  }).length;

  const statusDistribution = [
    { name: 'Active', value: users.filter(u => u.status === 'Active').length, color: '#00c9a7' },
    { name: 'Inactive', value: users.filter(u => u.status === 'Inactive').length, color: '#b0b0b0' },
  ];

  const handleSendEmail = () => {
    toast.success(`Email sent to ${selectedUser.name}`);
    setEmailDialog(false);
    setEmailData({ subject: '', message: '' });
  };

  const handleAddCredits = () => {
    toast.success(`₹${creditsAmount} added to ${selectedUser.name}'s wallet`);
    setCreditsDialog(false);
    setCreditsAmount('');
  };

  const handleRemovePenalty = (penaltyId) => {
    toast.success('Penalty removed successfully');
    // In real app: update backend
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>User Management</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Search, view, and manage all registered users</Typography>
      </motion.div>

      {/* Search & Filter */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card sx={{ mb: 3 }}>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search by name, email, or vehicle number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ color: 'text.secondary' }} /></InputAdornment> }}
              />
              <TextField select size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ minWidth: 130 }}>
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </TextField>
            </Stack>
          </CardContent>
        </Card>
      </motion.div>

      {/* Users Table */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card sx={{ mb: 3 }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                  <TableCell>User</TableCell>
                  <TableCell>Vehicle</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Current Booking</TableCell>
                  <TableCell align="right">Bookings</TableCell>
                  <TableCell align="right">Spent</TableCell>
                  <TableCell align="right">Wallet</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((user) => (
                  <TableRow key={user.id} sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }} onClick={() => setSelectedUser(user)}>
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar sx={{ width: 30, height: 30, bgcolor: 'primary.main', fontSize: '0.75rem', fontWeight: 700 }}>{(user.name || user.email || '?').charAt(0)}</Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={600} sx={{ lineHeight: 1.3 }}>{user.name || user.userId || 'Unknown'}</Typography>
                          <Typography variant="caption" color="text.secondary">{user.email}</Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell><Typography variant="caption">{user.vehicle}</Typography></TableCell>
                    <TableCell><Chip label={user.status} size="small" color={user.status === 'Active' ? 'success' : 'default'} sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }} /></TableCell>
                    <TableCell><Typography variant="caption" color={user.booking === 'None' ? 'text.secondary' : 'text.primary'} fontWeight={user.booking !== 'None' ? 600 : 400}>{user.booking}</Typography></TableCell>
                    <TableCell align="right"><Typography variant="body2" fontWeight={500}>{user.totalBookings}</Typography></TableCell>
                    <TableCell align="right"><Typography variant="body2" fontWeight={500}>₹{(user.totalSpent || 0).toLocaleString()}</Typography></TableCell>
                    <TableCell align="right"><Typography variant="body2">₹{(user.wallet || user.walletBalance || 0).toLocaleString()}</Typography></TableCell>
                    <TableCell>
                      <IconButton size="small" onClick={(e) => { e.stopPropagation(); setSelectedUser(user); }}><Visibility sx={{ fontSize: 16 }} /></IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination component="div" count={filtered.length} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage} rowsPerPageOptions={[7]} />
        </Card>
      </motion.div>

      {/* Stats */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <Grid container spacing={2}>
          <Grid item xs={6} sm={3}><Card sx={{ textAlign: 'center', py: 2 }}><Typography variant="h5" fontWeight={700}>{totalUsers}</Typography><Typography variant="caption" color="text.secondary">Total Users</Typography></Card></Grid>
          <Grid item xs={6} sm={3}><Card sx={{ textAlign: 'center', py: 2 }}><Typography variant="h5" fontWeight={700} color="success.main">{activeToday}</Typography><Typography variant="caption" color="text.secondary">Parked Now</Typography></Card></Grid>
          <Grid item xs={6} sm={3}><Card sx={{ textAlign: 'center', py: 2 }}><Typography variant="h5" fontWeight={700} color="primary.main">{newThisWeek}</Typography><Typography variant="caption" color="text.secondary">New This Week</Typography></Card></Grid>
          <Grid item xs={12} sm={3}>
            <Card sx={{ py: 1 }}>
              <Box sx={{ height: 80 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={statusDistribution} cx="50%" cy="50%" outerRadius={30} dataKey="value">{statusDistribution.map(e => <Cell key={e.name} fill={e.color} />)}</Pie><Tooltip formatter={v => [v, 'Users']} /></PieChart>
                </ResponsiveContainer>
              </Box>
            </Card>
          </Grid>
        </Grid>
      </motion.div>

      {/* USER DETAIL MODAL */}
      <Dialog open={Boolean(selectedUser)} onClose={() => setSelectedUser(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        {selectedUser && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
              <Typography variant="h6" fontWeight={700}>User Details</Typography>
              <IconButton onClick={() => setSelectedUser(null)}><Close /></IconButton>
            </DialogTitle>
            <DialogContent>
              {/* User header */}
              <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
                <Avatar sx={{ width: 50, height: 50, bgcolor: 'primary.main', fontWeight: 700, fontSize: '1.2rem' }}>{selectedUser.name.charAt(0)}</Avatar>
                <Box>
                  <Typography variant="h6" fontWeight={700}>{selectedUser.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{selectedUser.email} · {selectedUser.phone}</Typography>
                </Box>
              </Stack>

              {/* Details */}
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={6}><Typography variant="caption" color="text.secondary">Vehicle</Typography><Typography variant="body2" fontWeight={600}>{selectedUser.vehicle}</Typography></Grid>
                <Grid item xs={6}><Typography variant="caption" color="text.secondary">Current Booking</Typography><Typography variant="body2" fontWeight={600}>{selectedUser.booking}</Typography></Grid>
                <Grid item xs={4}><Typography variant="caption" color="text.secondary">Total Bookings</Typography><Typography variant="body1" fontWeight={700}>{selectedUser.totalBookings}</Typography></Grid>
                <Grid item xs={4}><Typography variant="caption" color="text.secondary">Total Spent</Typography><Typography variant="body1" fontWeight={700}>₹{(selectedUser.totalSpent || 0).toLocaleString()}</Typography></Grid>
                <Grid item xs={4}><Typography variant="caption" color="text.secondary">Wallet</Typography><Typography variant="body1" fontWeight={700} color="success.main">₹{(selectedUser.wallet || selectedUser.walletBalance || 0).toLocaleString()}</Typography></Grid>
              </Grid>

              <Divider sx={{ mb: 2 }} />

              {/* Booking history */}
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Recent Bookings</Typography>
              <TableContainer sx={{ mb: 2 }}>
                <Table size="small">
                  <TableHead><TableRow sx={{ '& th': { fontSize: '0.65rem', fontWeight: 700, color: 'text.secondary' } }}><TableCell>Date</TableCell><TableCell>Zone</TableCell><TableCell>Time</TableCell><TableCell>Amount</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
                  <TableBody>
                    {userBookings.map(b => (
                      <TableRow key={b.id}>
                        <TableCell><Typography variant="caption">{b.date}</Typography></TableCell>
                        <TableCell><Typography variant="caption">{b.zone} #{b.slot}</Typography></TableCell>
                        <TableCell><Typography variant="caption">{b.time}</Typography></TableCell>
                        <TableCell><Typography variant="caption" fontWeight={600}>₹{b.amount}</Typography></TableCell>
                        <TableCell><Chip label={b.status} size="small" color={b.status === 'Completed' ? 'success' : b.status === 'Active' ? 'primary' : 'warning'} sx={{ fontSize: '0.55rem', height: 18 }} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* Penalties */}
              {(selectedUser.penalties || []).length > 0 && (
                <>
                  <Typography variant="subtitle2" fontWeight={700} color="error.main" sx={{ mb: 1 }}>Penalties ({(selectedUser.penalties || []).length})</Typography>
                  <Stack spacing={0.5} sx={{ mb: 2 }}>
                    {(selectedUser.penalties || []).map(p => (
                      <Stack key={p.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1, borderRadius: 1, bgcolor: 'action.hover' }}>
                        <Typography variant="caption">{p.date} — {p.reason} (₹{p.amount})</Typography>
                      </Stack>
                    ))}
                  </Stack>
                </>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5, flexWrap: 'wrap', gap: 1 }}>
              <Button size="small" variant="outlined" startIcon={<Email />} onClick={() => setEmailDialog(true)} sx={{ borderRadius: 2, textTransform: 'none' }}>Send Email</Button>
              <Button size="small" variant="outlined" startIcon={<Add />} onClick={() => setCreditsDialog(true)} sx={{ borderRadius: 2, textTransform: 'none' }}>Add Funds</Button>
              {(selectedUser.penalties || []).length > 0 && (
                <Button size="small" variant="outlined" color="warning" startIcon={<RemoveCircle />} onClick={() => setPenaltyDialog(true)} sx={{ borderRadius: 2, textTransform: 'none' }}>Remove Penalty</Button>
              )}
              <Button size="small" variant="outlined" startIcon={<History />} sx={{ borderRadius: 2, textTransform: 'none' }}>Full History</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* SEND EMAIL DIALOG */}
      <Dialog open={emailDialog} onClose={() => setEmailDialog(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Send Email</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="To" value={selectedUser?.email || ''} disabled fullWidth size="small" />
            <TextField label="Subject" value={emailData.subject} onChange={(e) => setEmailData({ ...emailData, subject: e.target.value })} fullWidth size="small" placeholder="e.g., Booking reminder" />
            <TextField label="Message" value={emailData.message} onChange={(e) => setEmailData({ ...emailData, message: e.target.value })} fullWidth multiline rows={4} placeholder="Type your message here..." />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setEmailDialog(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button variant="contained" onClick={handleSendEmail} sx={{ borderRadius: 2, textTransform: 'none' }}>Send Email</Button>
        </DialogActions>
      </Dialog>

      {/* ADD CREDITS DIALOG */}
      <Dialog open={creditsDialog} onClose={() => setCreditsDialog(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Add Wallet Funds</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">Add funds to {selectedUser?.name}'s wallet</Typography>
            <TextField label="Amount (₹)" type="number" value={creditsAmount} onChange={(e) => setCreditsAmount(e.target.value)} fullWidth size="small" placeholder="e.g., 100" />
            <TextField label="Reason" select value={creditsReason} onChange={(e) => setCreditsReason(e.target.value)} fullWidth size="small">
              <MenuItem value="Refund">Refund</MenuItem>
              <MenuItem value="Compensation">Compensation</MenuItem>
              <MenuItem value="Correction">Correction</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCreditsDialog(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button variant="contained" onClick={handleAddCredits} disabled={!creditsAmount} sx={{ borderRadius: 2, textTransform: 'none' }}>Add ₹{creditsAmount || '0'}</Button>
        </DialogActions>
      </Dialog>

      {/* REMOVE PENALTY DIALOG */}
      <Dialog open={penaltyDialog} onClose={() => setPenaltyDialog(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Remove Penalty</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Select a penalty to remove from {selectedUser?.name}'s record:</Typography>
          <Stack spacing={1}>
            {(selectedUser?.penalties || []).map(p => (
              <Stack key={p.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Box>
                  <Typography variant="body2" fontWeight={600}>{p.reason} — ₹{p.amount}</Typography>
                  <Typography variant="caption" color="text.secondary">{p.date}</Typography>
                </Box>
                <Button size="small" color="error" variant="outlined" onClick={() => { handleRemovePenalty(p.id); setPenaltyDialog(false); }} sx={{ borderRadius: 2, textTransform: 'none' }}>Remove</Button>
              </Stack>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPenaltyDialog(false)} sx={{ textTransform: 'none' }}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default AdminUserManagement;
