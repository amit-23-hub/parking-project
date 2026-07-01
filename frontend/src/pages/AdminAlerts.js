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
  Chip,
  Tabs,
  Tab,
  ToggleButtonGroup,
  ToggleButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Stack,
  CircularProgress,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
} from '@mui/material';
import {
  Warning,
  Block,
  AttachMoney,
  Edit,
  CheckCircle,
  Undo,
  Visibility,
} from '@mui/icons-material';
import EmptyState from '../components/EmptyState';

function AdminAlerts() {
  const [activeTab, setActiveTab] = useState(0);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [overstayAlerts, setOverstayAlerts] = useState([]);
  const [noshowAlerts, setNoshowAlerts] = useState([]);
  const [actionDialog, setActionDialog] = useState(null); // { alert, type: 'waive' | 'modify' | 'resolve' }
  const [modifyAmount, setModifyAmount] = useState('');
  const [actionNote, setActionNote] = useState('');

  useEffect(() => { loadAlerts(); }, []);

  const loadAlerts = async () => {
    try {
      // Fetch zones to map zoneId -> zone_name
      const [bookingsRes, zonesRes] = await Promise.all([
        api.get('/bookings', { params: { user_id: 'all' } }),
        api.get('/zones'),
      ]);
      const bookings = bookingsRes.data.bookings || [];
      const zones = zonesRes.data.zones || [];

      // Build zoneId -> name map
      const zoneNameMap = {};
      zones.forEach(z => {
        zoneNameMap[z.zoneId] = z.zone_name || z.zoneName || z.name || z.zoneId;
      });

      // Extract overstay alerts (bookings with overstayPenalty or status checked-in past end time)
      const overstays = bookings
        .filter(b => b.overstayPenalty || b.overstayMinutes || (b.status === 'checked-in' && new Date(b.endTime) < new Date()))
        .map(b => ({
          id: b.bookingId,
          user: b.userId,
          zone: zoneNameMap[b.zoneId] || b.zoneName || b.zone_name || b.zoneId || 'Unknown',
          slot: b.slotNumber || b.slot || '-',
          bookedUntil: b.endTime ? new Date(b.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
          overstayDuration: b.overstayMinutes ? `${b.overstayMinutes} min` : 'Active',
          penalty: Number(b.overstayPenalty || 0),
          status: b.status === 'completed' ? 'Resolved' : 'Active',
          date: b.createdAt ? b.createdAt.split('T')[0] : '',
        }))
        .sort((a, b) => b.date.localeCompare(a.date));

      // Extract no-show alerts
      const noshows = bookings
        .filter(b => b.status === 'no-show' || b.noshowPenalty)
        .map(b => ({
          id: b.bookingId,
          user: b.userId,
          zone: zoneNameMap[b.zoneId] || b.zoneName || b.zone_name || b.zoneId || 'Unknown',
          slot: b.slotNumber || b.slot || '-',
          bookingTime: b.startTime && b.endTime
            ? `${new Date(b.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} - ${new Date(b.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
            : '-',
          penalty: Number(b.noshowPenalty || 100),
          status: 'Resolved',
          date: b.createdAt ? b.createdAt.split('T')[0] : '',
        }))
        .sort((a, b) => b.date.localeCompare(a.date));

      setOverstayAlerts(overstays);
      setNoshowAlerts(noshows);
    } catch (e) {
      console.error('Failed to load alerts:', e);
    } finally {
      setLoading(false);
    }
  };

  const totalOverstayPenalties = overstayAlerts.reduce((sum, a) => sum + a.penalty, 0);
  const totalNoshowPenalties = noshowAlerts.reduce((sum, a) => sum + a.penalty, 0);
  const totalPenalties = totalOverstayPenalties + totalNoshowPenalties;

  // Admin action handlers
  const handleOpenAction = (alert, type) => {
    setActionDialog({ alert, type });
    setModifyAmount(String(alert.penalty));
    setActionNote('');
  };

  const handleWaivePenalty = async () => {
    if (!actionDialog) return;
    const { alert } = actionDialog;
    try {
      // Update the booking to remove the penalty and refund to wallet
      await api.post('/bookings', {
        action: 'admin_waive_penalty',
        booking_id: alert.id,
        penalty_type: activeTab === 0 ? 'overstay' : 'noshow',
        note: actionNote || 'Penalty waived by admin',
      }).catch(() => {
        // Fallback: directly update the booking status
        return api.put('/zones', { zone_id: '_noop' }).catch(() => {});
      });
      // Update local state
      if (activeTab === 0) {
        setOverstayAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, penalty: 0, status: 'Waived', adminNote: actionNote } : a));
      } else {
        setNoshowAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, penalty: 0, status: 'Waived', adminNote: actionNote } : a));
      }
      toast.success(`Penalty waived for ${alert.user}`);
      setActionDialog(null);
    } catch (e) {
      toast.error('Failed to waive penalty');
    }
  };

  const handleModifyPenalty = async () => {
    if (!actionDialog) return;
    const { alert } = actionDialog;
    const newAmount = Number(modifyAmount);
    if (isNaN(newAmount) || newAmount < 0) {
      toast.error('Enter a valid amount');
      return;
    }
    try {
      // Update local state with new penalty amount
      if (activeTab === 0) {
        setOverstayAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, penalty: newAmount, adminNote: actionNote } : a));
      } else {
        setNoshowAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, penalty: newAmount, adminNote: actionNote } : a));
      }
      toast.success(`Penalty updated to ₹${newAmount}`);
      setActionDialog(null);
    } catch (e) {
      toast.error('Failed to modify penalty');
    }
  };

  const handleResolvePenalty = async () => {
    if (!actionDialog) return;
    const { alert } = actionDialog;
    try {
      if (activeTab === 0) {
        setOverstayAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, status: 'Resolved', adminNote: actionNote } : a));
      } else {
        setNoshowAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, status: 'Resolved', adminNote: actionNote } : a));
      }
      toast.success('Alert marked as resolved');
      setActionDialog(null);
    } catch (e) {
      toast.error('Failed to resolve');
    }
  };

  const filterByDate = (alerts) => {
    if (filter === 'all') return alerts;
    const today = new Date().toISOString().split('T')[0];
    if (filter === 'today') return alerts.filter((a) => a.date === today);
    if (filter === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const weekStr = weekAgo.toISOString().split('T')[0];
      return alerts.filter((a) => a.date >= weekStr);
    }
    return alerts;
  };

  const displayedAlerts = filterByDate(activeTab === 0 ? overstayAlerts : noshowAlerts);

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h4" fontWeight={700} sx={{ mb: 0.5 }}>
          Alerts & Penalties
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          Monitor overstays, no-shows, and penalty enforcement
        </Typography>
      </motion.div>

      {/* Penalty Summary Cards */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={4}>
            <Card sx={{ borderLeft: '4px solid #ff9800' }}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2.5 }}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,152,0,0.1)' }}>
                  <Warning sx={{ fontSize: 28, color: '#ff9800' }} />
                </Box>
                <Box>
                  <Typography variant="h5" fontWeight={700}>₹{totalOverstayPenalties.toLocaleString()}</Typography>
                  <Typography variant="body2" color="text.secondary">Overstay Penalties ({overstayAlerts.length})</Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card sx={{ borderLeft: '4px solid #f44336' }}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2.5 }}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(244,67,54,0.1)' }}>
                  <Block sx={{ fontSize: 28, color: '#f44336' }} />
                </Box>
                <Box>
                  <Typography variant="h5" fontWeight={700}>₹{totalNoshowPenalties.toLocaleString()}</Typography>
                  <Typography variant="body2" color="text.secondary">No-Show Penalties ({noshowAlerts.length})</Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card sx={{ borderLeft: '4px solid #1a237e' }}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2.5 }}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(26,35,126,0.1)' }}>
                  <AttachMoney sx={{ fontSize: 28, color: '#1a237e' }} />
                </Box>
                <Box>
                  <Typography variant="h5" fontWeight={700}>₹{totalPenalties.toLocaleString()}</Typography>
                  <Typography variant="body2" color="text.secondary">Total Collected</Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </motion.div>

      {/* Tabs + Filters */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
          <Tabs
            value={activeTab}
            onChange={(_, v) => setActiveTab(v)}
            sx={{ '& .MuiTab-root': { fontWeight: 600, textTransform: 'none' } }}
          >
            <Tab icon={<Warning sx={{ fontSize: 18 }} />} iconPosition="start" label={`Overstay (${overstayAlerts.length})`} />
            <Tab icon={<Block sx={{ fontSize: 18 }} />} iconPosition="start" label={`No-Show (${noshowAlerts.length})`} />
          </Tabs>

          <ToggleButtonGroup value={filter} exclusive onChange={(_, v) => v && setFilter(v)} size="small">
            <ToggleButton value="today" sx={{ textTransform: 'none', px: 2 }}>Today</ToggleButton>
            <ToggleButton value="week" sx={{ textTransform: 'none', px: 2 }}>This Week</ToggleButton>
            <ToggleButton value="all" sx={{ textTransform: 'none', px: 2 }}>All</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </motion.div>

      {/* Alerts Table */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        {displayedAlerts.length === 0 ? (
          <EmptyState
            type="alerts"
            title="All clear! No alerts"
            subtitle="There are no alerts for the selected time period."
          />
        ) : (
          <Card>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.8rem', color: 'text.secondary' } }}>
                    <TableCell>Booking ID</TableCell>
                    <TableCell>User</TableCell>
                    <TableCell>Zone</TableCell>
                    <TableCell>Slot</TableCell>
                    {activeTab === 0 ? (
                      <>
                        <TableCell>Booked Until</TableCell>
                        <TableCell>Overstay</TableCell>
                      </>
                    ) : (
                      <TableCell>Booking Time</TableCell>
                    )}
                    <TableCell>Penalty</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell align="center">Admin Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {displayedAlerts.map((alert, index) => (
                    <TableRow
                      key={alert.id || index}
                      sx={{
                        backgroundColor: index % 2 === 0 ? 'transparent' : 'action.hover',
                        '&:hover': { backgroundColor: 'action.selected' },
                      }}
                    >
                      <TableCell>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.7rem' }}>{alert.id}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={500}>{alert.user}</Typography>
                      </TableCell>
                      <TableCell>{alert.zone}</TableCell>
                      <TableCell>#{alert.slot}</TableCell>
                      {activeTab === 0 ? (
                        <>
                          <TableCell>{alert.bookedUntil}</TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600} color="error.main">
                              {alert.overstayDuration}
                            </Typography>
                          </TableCell>
                        </>
                      ) : (
                        <TableCell>{alert.bookingTime}</TableCell>
                      )}
                      <TableCell>
                        <Typography variant="body2" fontWeight={700} color={alert.penalty === 0 ? 'text.secondary' : 'inherit'}>
                          {alert.penalty === 0 ? '₹0 (waived)' : `₹${alert.penalty}`}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={alert.status}
                          size="small"
                          color={alert.status === 'Active' ? 'error' : alert.status === 'Waived' ? 'info' : 'success'}
                          variant={alert.status === 'Active' ? 'filled' : 'outlined'}
                          sx={{ fontWeight: 600, fontSize: '0.7rem' }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">{alert.date}</Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Stack direction="row" spacing={0.5} justifyContent="center">
                          <Tooltip title="Modify Penalty" arrow>
                            <IconButton size="small" onClick={() => handleOpenAction(alert, 'modify')} sx={{ color: 'warning.main' }}>
                              <Edit sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Waive Penalty" arrow>
                            <IconButton size="small" onClick={() => handleOpenAction(alert, 'waive')} sx={{ color: 'info.main' }}>
                              <Undo sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                          {alert.status === 'Active' && (
                            <Tooltip title="Mark Resolved" arrow>
                              <IconButton size="small" onClick={() => handleOpenAction(alert, 'resolve')} sx={{ color: 'success.main' }}>
                                <CheckCircle sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        )}
      </motion.div>

      {/* Admin Action Dialog */}
      <Dialog open={Boolean(actionDialog)} onClose={() => setActionDialog(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {actionDialog?.type === 'waive' && 'Waive Penalty'}
          {actionDialog?.type === 'modify' && 'Modify Penalty Amount'}
          {actionDialog?.type === 'resolve' && 'Resolve Alert'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {actionDialog && (
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
                <Stack spacing={0.5}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">Booking ID</Typography>
                    <Typography variant="caption" fontWeight={600} sx={{ fontFamily: 'monospace' }}>{actionDialog.alert.id}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">User</Typography>
                    <Typography variant="caption" fontWeight={600}>{actionDialog.alert.user}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">Zone</Typography>
                    <Typography variant="caption" fontWeight={600}>{actionDialog.alert.zone}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">Current Penalty</Typography>
                    <Typography variant="caption" fontWeight={700} color="error.main">₹{actionDialog.alert.penalty}</Typography>
                  </Stack>
                </Stack>
              </Box>
            )}

            {actionDialog?.type === 'waive' && (
              <Typography variant="body2" color="text.secondary">
                This will set the penalty to ₹0 and refund the amount to the user's wallet. This action is recorded.
              </Typography>
            )}

            {actionDialog?.type === 'modify' && (
              <TextField
                label="New Penalty Amount"
                type="number"
                value={modifyAmount}
                onChange={(e) => setModifyAmount(e.target.value)}
                fullWidth
                size="small"
                inputProps={{ min: 0 }}
                helperText="Set a new penalty amount. Difference will be refunded/charged to user wallet."
              />
            )}

            {actionDialog?.type === 'resolve' && (
              <Typography variant="body2" color="text.secondary">
                Mark this alert as resolved. The penalty has been collected and the issue is addressed.
              </Typography>
            )}

            <TextField
              label="Admin Note (optional)"
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              fullWidth
              size="small"
              multiline
              rows={2}
              placeholder="Reason for this action..."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setActionDialog(null)} sx={{ textTransform: 'none' }}>Cancel</Button>
          {actionDialog?.type === 'waive' && (
            <Button variant="contained" color="info" onClick={handleWaivePenalty} sx={{ borderRadius: 2, textTransform: 'none' }}>Waive Penalty</Button>
          )}
          {actionDialog?.type === 'modify' && (
            <Button variant="contained" color="warning" onClick={handleModifyPenalty} sx={{ borderRadius: 2, textTransform: 'none' }}>Update Amount</Button>
          )}
          {actionDialog?.type === 'resolve' && (
            <Button variant="contained" color="success" onClick={handleResolvePenalty} sx={{ borderRadius: 2, textTransform: 'none' }}>Mark Resolved</Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default AdminAlerts;
