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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  LinearProgress,
  CircularProgress,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TablePagination,
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  DirectionsCar,
  TwoWheeler,
  ElectricCar,
  Accessible,
  Layers,
  Close,
  History,
  FilterList,
} from '@mui/icons-material';

// Zone constants
const emptyZone = { name: '', floor: 'Ground', totalSlots: 20, location: '', normalRate: 40, peakRate: 60, peakStart: '09:00', peakEnd: '18:00', weekendRate: 50, slotTypes: ['Car'], status: 'Active' };

const floors = ['Ground', '1st', '2nd', '3rd', 'Basement'];
const statuses = ['Active', 'Maintenance', 'Closed'];
const allSlotTypes = ['Car', 'Bike', 'SUV', 'EV', 'Handicapped'];
const slotTypeIcons = { Car: <DirectionsCar sx={{ fontSize: 14 }} />, Bike: <TwoWheeler sx={{ fontSize: 14 }} />, SUV: <DirectionsCar sx={{ fontSize: 14 }} />, EV: <ElectricCar sx={{ fontSize: 14 }} />, Handicapped: <Accessible sx={{ fontSize: 14 }} /> };
const statusColors = { Active: 'success', Maintenance: 'warning', Closed: 'error' };

function AdminZoneManagement() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingZone, setEditingZone] = useState(null);
  const [formData, setFormData] = useState(emptyZone);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Booking history state
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [zoneFilter, setZoneFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => { loadZones(); loadBookings(); }, []);

  const loadBookings = async () => {
    try {
      const res = await api.get('/bookings', { params: { user_id: 'all' } });
      setBookings(res.data.bookings || []);
    } catch (e) {
      console.error(e);
    } finally {
      setBookingsLoading(false);
    }
  };

  const loadZones = async () => {
    try {
      const [zonesRes, pricingRes] = await Promise.all([
        api.get('/zones'),
        api.get('/pricing').catch(() => ({ data: { pricing: [] } })),
      ]);
      const zonesData = zonesRes.data.zones || [];

      // Build pricing map
      const pricingMap = {};
      (pricingRes.data.pricing || []).forEach(p => {
        if (p.zoneId && !p.zoneId.startsWith('_system')) {
          pricingMap[p.zoneId] = p;
        }
      });

      // Enrich zones with pricing data
      zonesData.forEach(z => {
        const pricing = pricingMap[z.zoneId] || {};
        z.peakRate = pricing.peakRate !== undefined ? Number(pricing.peakRate) : undefined;
        z.peakStart = pricing.peakStart || undefined;
        z.peakEnd = pricing.peakEnd || undefined;
        z.weekendRate = pricing.weekendRate !== undefined ? Number(pricing.weekendRate) : undefined;
      });

      // Sort alphabetically by zone name
      zonesData.sort((a, b) => {
        const nameA = (a.zoneName || a.zone_name || a.name || a.zoneId || '').toLowerCase();
        const nameB = (b.zoneName || b.zone_name || b.name || b.zoneId || '').toLowerCase();
        return nameA.localeCompare(nameB);
      });
      setZones(zonesData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => { setEditingZone(null); setFormData(emptyZone); setDialogOpen(true); };
  const openEdit = (zone) => {
    setEditingZone(zone);
    const rate = zone.hourly_rate || zone.hourlyRate || zone.normalRate || 30;
    setFormData({
      name: zone.zone_name || zone.zoneName || zone.name || '',
      floor: zone.floor || 'Ground',
      totalSlots: zone.total_slots || zone.totalSlots || 20,
      location: zone.location || '',
      normalRate: rate,
      peakRate: zone.peakRate !== undefined ? zone.peakRate : Math.round(rate * 1.5),
      peakStart: zone.peakStart || '09:00',
      peakEnd: zone.peakEnd || '18:00',
      weekendRate: zone.weekendRate !== undefined ? zone.weekendRate : Math.round(rate * 1.2),
      slotTypes: zone.slotTypes || ['Car'],
      status: zone.status || 'Active',
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) { toast.error('Zone name is required'); return; }
    try {
      let zoneId;
      if (editingZone) {
        zoneId = editingZone.zoneId || editingZone.id;
        await api.put('/zones', {
          zone_id: zoneId,
          zone_name: formData.name,
          floor: formData.floor,
          hourly_rate: formData.normalRate,
          total_slots: formData.totalSlots,
          location: formData.location,
          slot_types: formData.slotTypes,
          status: formData.status,
        });
        toast.success(`${formData.name} updated`);
      } else {
        const res = await api.post('/zones', {
          zone_name: formData.name,
          floor: formData.floor,
          hourly_rate: formData.normalRate,
          total_slots: formData.totalSlots,
          location: formData.location,
          slot_types: formData.slotTypes,
          status: formData.status,
        });
        zoneId = res.data.zone_id;
        toast.success(`${formData.name} created`);
      }

      // Also save pricing rules for this zone
      if (zoneId) {
        await api.post('/pricing', {
          zone_id: zoneId,
          normal_rate: formData.normalRate,
          peak_rate: formData.peakRate,
          weekend_rate: formData.weekendRate,
          peak_start: formData.peakStart,
          peak_end: formData.peakEnd,
        });
      }

      setDialogOpen(false);
      loadZones();
    } catch (e) {
      console.error(e);
      toast.error('Failed to save zone');
    }
  };

  const handleDelete = async (zoneId) => {
    try {
      await api.delete('/zones', { data: { zone_id: zoneId } });
      loadZones();
      toast.success('Zone deleted');
    } catch (e) {
      console.error(e);
      toast.error('Failed to delete zone');
    }
    setDeleteConfirm(null);
  };

  const handleSlotTypeToggle = (type) => {
    setFormData(prev => ({
      ...prev,
      slotTypes: prev.slotTypes.includes(type) ? prev.slotTypes.filter(t => t !== type) : [...prev.slotTypes, type],
    }));
  };

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 4 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>Zone Management</Typography>
            <Typography variant="body2" color="text.secondary">Create, edit, and manage parking zones</Typography>
          </Box>
          <Button variant="contained" startIcon={<Add />} onClick={openCreate} sx={{ borderRadius: 2, textTransform: 'none' }}>Add New Zone</Button>
        </Stack>
      </motion.div>

      {loading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box> :
      /* Zone Cards Grid */
      <Grid container spacing={3}>
        {zones.map((zone, i) => {
          const total = zone.totalSlots || zone.total_slots || 20;
          const available = zone.availableSlots || zone.available_slots || zone.available || total;
          const occupancy = total > 0 ? Math.round(((total - available) / total) * 100) : 0;
          const name = zone.zoneName || zone.zone_name || zone.name || `Zone ${zone.zoneId}`;
          return (
            <Grid item xs={12} md={6} key={zone.zoneId || zone.id || i}>
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card>
                  <CardContent sx={{ p: 3 }}>
                    {/* Header */}
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 2 }}>
                      <Box>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="h6" fontWeight={700}>{name}</Typography>
                          <Chip label={zone.status} size="small" color={statusColors[zone.status]} sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }} />
                        </Stack>
                        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.5 }}>
                          <Layers sx={{ fontSize: 14, color: 'text.secondary' }} />
                          <Typography variant="caption" color="text.secondary">{zone.floor} · {zone.location}</Typography>
                        </Stack>
                      </Box>
                      <Stack direction="row" spacing={0.5}>
                        <IconButton size="small" onClick={() => openEdit(zone)}><Edit sx={{ fontSize: 16 }} /></IconButton>
                        <IconButton size="small" color="error" onClick={() => setDeleteConfirm(zone.zoneId)}><Delete sx={{ fontSize: 16 }} /></IconButton>
                      </Stack>
                    </Stack>

                    {/* Capacity */}
                    <Box sx={{ mb: 2 }}>
                      <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">{total} slots ({available} available)</Typography>
                        <Typography variant="caption" fontWeight={700}>{occupancy}%</Typography>
                      </Stack>
                      <LinearProgress variant="determinate" value={occupancy} sx={{ height: 5, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 3, bgcolor: occupancy > 80 ? 'error.main' : occupancy > 50 ? 'warning.main' : 'success.main' } }} />
                    </Box>

                    {/* Pricing */}
                    <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
                      <Chip label={`Rate: ₹${zone.hourlyRate || zone.hourly_rate || zone.normalRate || 30}/hr`} size="small" variant="outlined" sx={{ fontSize: '0.65rem' }} />
                    </Stack>

                    {/* Peak hours + slot types */}
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" color="text.secondary">Floor: {zone.floor || '-'}</Typography>
                      <Stack direction="row" spacing={0.5}>
                        {(zone.slotTypes || []).map(t => (
                          <Chip key={t} icon={slotTypeIcons[t]} label={t} size="small" sx={{ fontSize: '0.55rem', height: 20 }} />
                        ))}
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              </motion.div>
            </Grid>
          );
        })}
      </Grid>}

      {/* BOOKING HISTORY SECTION */}
      <Box sx={{ mt: 6 }}>
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <History sx={{ color: 'primary.main' }} />
              <Box>
                <Typography variant="h5" fontWeight={700}>Booking History</Typography>
                <Typography variant="body2" color="text.secondary">All bookings across zones</Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={2}>
              <TextField
                select
                size="small"
                label="Zone"
                value={zoneFilter}
                onChange={(e) => { setZoneFilter(e.target.value); setPage(0); }}
                sx={{ minWidth: 150 }}
                InputProps={{ startAdornment: <FilterList sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} /> }}
              >
                <MenuItem value="all">All Zones</MenuItem>
                {zones.map(z => (
                  <MenuItem key={z.zoneId} value={z.zoneId}>{z.zoneName || z.zone_name || z.zoneId}</MenuItem>
                ))}
              </TextField>
              <TextField
                select
                size="small"
                label="Status"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
                sx={{ minWidth: 140 }}
              >
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="confirmed">Confirmed</MenuItem>
                <MenuItem value="checked-in">Checked In</MenuItem>
                <MenuItem value="completed">Completed</MenuItem>
                <MenuItem value="cancelled">Cancelled</MenuItem>
                <MenuItem value="no-show">No Show</MenuItem>
              </TextField>
            </Stack>
          </Stack>
        </motion.div>

        {bookingsLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
        ) : (
          <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Booking ID</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>User</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Zone</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Slot</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Time</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Amount</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem' }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(() => {
                    const filtered = bookings
                      .filter(b => zoneFilter === 'all' || b.zoneId === zoneFilter)
                      .filter(b => statusFilter === 'all' || b.status === statusFilter);
                    const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

                    if (filtered.length === 0) {
                      return (
                        <TableRow>
                          <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                            <Typography variant="body2" color="text.secondary">No bookings found</Typography>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    return paginated.map((booking) => {
                      const bookingStatus = booking.status || 'confirmed';
                      const bookingStatusColors = {
                        confirmed: 'info',
                        'checked-in': 'warning',
                        completed: 'success',
                        cancelled: 'default',
                        'no-show': 'error',
                      };
                      const zoneName = booking.zoneName || booking.zone_name || booking.zoneId || '-';
                      const slotNum = booking.slotNumber || booking.slot || '-';
                      const dateStr = booking.startTime ? new Date(booking.startTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
                      const startStr = booking.startTime ? new Date(booking.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
                      const endStr = booking.endTime ? new Date(booking.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
                      const amount = Number(booking.amount || booking.cost || 0);

                      return (
                        <TableRow key={booking.bookingId} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                          <TableCell sx={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>{booking.bookingId}</TableCell>
                          <TableCell sx={{ fontSize: '0.75rem' }}>{booking.userId || '-'}</TableCell>
                          <TableCell sx={{ fontSize: '0.75rem' }}>{zoneName}</TableCell>
                          <TableCell sx={{ fontSize: '0.75rem' }}>#{slotNum}</TableCell>
                          <TableCell sx={{ fontSize: '0.75rem' }}>{dateStr}</TableCell>
                          <TableCell sx={{ fontSize: '0.75rem' }}>{startStr} - {endStr}</TableCell>
                          <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600 }}>₹{amount}</TableCell>
                          <TableCell>
                            <Chip
                              label={bookingStatus.replace('-', ' ')}
                              size="small"
                              color={bookingStatusColors[bookingStatus] || 'default'}
                              sx={{ fontSize: '0.6rem', height: 20, fontWeight: 600, textTransform: 'capitalize' }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    });
                  })()}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={bookings.filter(b => zoneFilter === 'all' || b.zoneId === zoneFilter).filter(b => statusFilter === 'all' || b.status === statusFilter).length}
              page={page}
              onPageChange={(e, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
              rowsPerPageOptions={[5, 10, 25, 50]}
            />
          </Paper>
        )}
      </Box>

      {/* CREATE/EDIT DIALOG */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" fontWeight={700}>{editingZone ? 'Edit Zone' : 'Create New Zone'}</Typography>
          <IconButton onClick={() => setDialogOpen(false)}><Close /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField label="Zone Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} fullWidth size="small" placeholder="e.g., Zone F - Rooftop" />
            <Stack direction="row" spacing={2}>
              <TextField label="Floor" select value={formData.floor} onChange={(e) => setFormData({ ...formData, floor: e.target.value })} fullWidth size="small">
                {floors.map(f => <MenuItem key={f} value={f}>{f}</MenuItem>)}
              </TextField>
              <TextField label="Total Slots" type="number" value={formData.totalSlots} onChange={(e) => setFormData({ ...formData, totalSlots: +e.target.value })} fullWidth size="small" />
            </Stack>
            <TextField label="Location Description" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} fullWidth size="small" placeholder="e.g., Near elevator, covered area" />

            <Divider />
            <Typography variant="subtitle2" fontWeight={700}>Rate</Typography>
            <TextField label="Hourly Rate (₹/hr)" type="number" value={formData.normalRate} onChange={(e) => setFormData({ ...formData, normalRate: +e.target.value })} fullWidth size="small" helperText="Base rate for this zone. Peak/weekend rates can be set on Pricing page." />

            <Divider />
            <Typography variant="subtitle2" fontWeight={700}>Slot Types</Typography>
            <FormGroup row>
              {allSlotTypes.map(type => (
                <FormControlLabel key={type} control={<Checkbox size="small" checked={formData.slotTypes.includes(type)} onChange={() => handleSlotTypeToggle(type)} />} label={type} sx={{ '& .MuiFormControlLabel-label': { fontSize: '0.8rem' } }} />
              ))}
            </FormGroup>

            <Divider />
            <TextField label="Status" select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} fullWidth size="small">
              {statuses.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDialogOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} sx={{ borderRadius: 2, textTransform: 'none' }}>{editingZone ? 'Save Changes' : 'Create Zone'}</Button>
        </DialogActions>
      </Dialog>

      {/* DELETE CONFIRM */}
      <Dialog open={Boolean(deleteConfirm)} onClose={() => setDeleteConfirm(null)} PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Zone?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">This will permanently remove the zone and all its slots. This action cannot be undone.</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteConfirm(null)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button variant="contained" color="error" onClick={() => handleDelete(deleteConfirm)} sx={{ borderRadius: 2, textTransform: 'none' }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default AdminZoneManagement;
