import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../App';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Grid,
  TextField,
  Breadcrumbs,
  Link,
  LinearProgress,
  Chip,
  Stack,
  Divider,
  CircularProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Dialog,
  DialogContent,
  Alert,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  NavigateNext,
  DirectionsCar,
  AccessTime,
  ArrowForward,
  LocationOn,
  Layers,
  ExpandMore,
  Info,
  CheckCircle,
  ContentCopy,
} from '@mui/icons-material';
import { getCancellationTiers } from '../utils/refundPolicy';

// Default zone (shown while loading from API)
const defaultZone = { name: 'Loading...', floor: '-', location: '-', total: 20, normalRate: 30, peakRate: 50, peakStart: 9, peakEnd: 18 };

const SLOTS_PER_ROW = 5;

// Get minimum time (next 30-min slot) for today
function getMinTime() {
  const now = new Date();
  // Allow current hour — only block times that are clearly past
  return `${String(now.getHours()).padStart(2, '0')}:00`;
}

// Calculate detailed cost with peak/normal split
function calculateDetailedCost(startTime, endTime, zone) {
  if (!startTime || !endTime) return null;

  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  if (endMins <= startMins) return null;

  const totalMins = endMins - startMins;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;

  // Calculate peak vs normal minutes
  const peakStartMins = zone.peakStart * 60;
  const peakEndMins = zone.peakEnd * 60;

  let peakMins = 0;
  let normalMins = 0;

  for (let m = startMins; m < endMins; m++) {
    if (m >= peakStartMins && m < peakEndMins) {
      peakMins++;
    } else {
      normalMins++;
    }
  }

  const peakCost = (peakMins / 60) * zone.peakRate;
  const normalCost = (normalMins / 60) * zone.normalRate;
  const totalCost = Math.round((peakCost + normalCost) * 100) / 100; // Round to 2 decimal places

  return {
    totalMins,
    hours,
    mins,
    durationText: mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`,
    peakMins,
    normalMins,
    peakCost: Math.round(peakCost * 100) / 100,
    normalCost: Math.round(normalCost * 100) / 100,
    totalCost,
    peakHours: (peakMins / 60).toFixed(1),
    normalHours: (normalMins / 60).toFixed(1),
    perMinPeak: Math.round((zone.peakRate / 60) * 100) / 100,
    perMinNormal: Math.round((zone.normalRate / 60) * 100) / 100,
    isPeakOnly: normalMins === 0,
    isNormalOnly: peakMins === 0,
  };
}

// Generate booking ID
function generateBookingId() {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0].replace(/-/g, '');
  const seq = String(Math.floor(Math.random() * 999) + 1).padStart(3, '0');
  return `BK-${dateStr}-${seq}`;
}

function SlotBooking() {
  const { zoneId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [bookingId, setBookingId] = useState('');
  const [timeError, setTimeError] = useState('');
  const [zone, setZone] = useState(defaultZone);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load zone and slots from API
  useEffect(() => {
    const loadZone = async () => {
      try {
        // Fetch zone with slots
        const res = await api.get('/zones', { params: { zone_id: zoneId, include_slots: 'true' } });

        // The API returns { zone, slots } when include_slots=true, or { zones } otherwise
        let zoneData = res.data.zone;
        let slotsData = res.data.slots;

        if (!zoneData) {
          // Fallback: try zones array
          const zones = res.data.zones || [];
          zoneData = zones.find(z => z.zoneId === zoneId) || zones[0];
        }

        // If still no zone found, try fetching all zones and find by ID
        if (!zoneData) {
          const allRes = await api.get('/zones');
          const allZones = allRes.data.zones || [];
          zoneData = allZones.find(z => z.zoneId === zoneId);
        }

        if (zoneData) {
          const rate = zoneData.hourlyRate || zoneData.hourly_rate || zoneData.normalRate || 30;
          const total = zoneData.totalSlots || zoneData.total_slots || 20;
          const available = zoneData.availableSlots || zoneData.available_slots || total;

          // Fetch pricing rules for this zone (peak rate, peak hours)
          let peakRate = Math.round(rate * 1.5);
          let peakStart = 9;
          let peakEnd = 18;
          try {
            const pricingRes = await api.get('/pricing', { params: { zone_id: zoneId } });
            const rules = pricingRes.data.pricing || [];
            const rule = rules.find(r => r.zoneId === zoneId) || rules[0];
            if (rule) {
              peakRate = rule.peakRate !== undefined ? Number(rule.peakRate) : peakRate;
              peakStart = rule.peakStart ? parseInt(rule.peakStart) : peakStart;
              peakEnd = rule.peakEnd ? parseInt(rule.peakEnd) : peakEnd;
              // Also use normalRate from pricing if available
              if (rule.normalRate !== undefined) {
                // normalRate from pricing takes priority
              }
            }
          } catch (e) { /* fallback to derived values */ }

          setZone({
            name: zoneData.zoneName || zoneData.zone_name || zoneData.name || `Zone ${zoneId}`,
            floor: zoneData.floor || '-',
            location: zoneData.location || '-',
            total,
            available,
            normalRate: rate,
            peakRate,
            peakStart,
            peakEnd,
          });

          // Build slots from API data or derive from zone availability
          if (slotsData && slotsData.length > 0) {
            setSlots(slotsData.map((s, i) => ({
              id: s.slotId || `slot-${i + 1}`,
              number: i + 1,
              row: String.fromCharCode(65 + Math.floor(i / 5)),
              status: s.status || 'available',
            })));
          } else {
            // Derive from available count: first (total - available) are occupied, rest are available
            const occupied = total - available;
            const generatedSlots = Array.from({ length: total }, (_, i) => ({
              id: `slot-${i + 1}`,
              number: i + 1,
              row: String.fromCharCode(65 + Math.floor(i / 5)),
              status: i < occupied ? 'occupied' : 'available',
            }));
            setSlots(generatedSlots);
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadZone();
  }, [zoneId]);
  const availableCount = slots.filter(s => s.status === 'available').length;
  const occupancyPercent = zone.total > 0 ? Math.round(((zone.total - availableCount) / zone.total) * 100) : 0;

  const today = new Date().toISOString().split('T')[0];
  const isToday = date === today;
  const minTime = isToday ? getMinTime() : '00:00';

  // Validate time selection
  useEffect(() => {
    if (!startTime || !endTime) { setTimeError(''); return; }
    if (endTime <= startTime) {
      setTimeError('End time must be after start time.');
      return;
    }
    if (isToday && startTime < minTime) {
      setTimeError(`Cannot book for past time. Earliest available: ${minTime}`);
      return;
    }
    setTimeError('');
  }, [startTime, endTime, date, isToday, minTime]);

  const costDetails = calculateDetailedCost(startTime, endTime, zone);
  const canConfirm = selectedSlot && startTime && endTime && costDetails && !timeError;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setConfirming(true);
    try {
      const res = await api.post('/bookings', {
        user_id: user?.email || user?.username,
        user_email: user?.email || user?.username,
        zone_id: zoneId,
        slot: selectedSlot,
        date,
        start_time: startTime,
        end_time: endTime,
        amount: costDetails.totalCost,
      });
      const id = res.data.booking_id || res.data.id || generateBookingId();
      setBookingId(id);
      setConfirming(false);
      setShowConfirmation(true);
    } catch (e) {
      console.error(e);
      toast.error('Failed to create booking');
      setConfirming(false);
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(bookingId);
    toast.success('Booking ID copied!');
  };

  // Group slots by row
  const rows = [];
  for (let i = 0; i < slots.length; i += SLOTS_PER_ROW) {
    rows.push(slots.slice(i, i + SLOTS_PER_ROW));
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (zone.name === 'Loading...' || slots.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
        <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>Zone Not Found</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>This zone may have been removed or the ID is invalid.</Typography>
        <Button variant="contained" onClick={() => navigate('/booking')} sx={{ borderRadius: 2, textTransform: 'none' }}>Select Another Zone</Button>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      {/* Breadcrumbs */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Breadcrumbs separator={<NavigateNext fontSize="small" />} sx={{ mb: 3 }}>
          <Link underline="hover" color="inherit" sx={{ cursor: 'pointer' }} onClick={() => navigate('/dashboard')}>Dashboard</Link>
          <Link underline="hover" color="inherit">{zone.name}</Link>
          <Typography color="text.primary" fontWeight={600}>Book Slot</Typography>
        </Breadcrumbs>
      </motion.div>

      <Grid container spacing={3}>
        {/* Left: Parking lot */}
        <Grid item xs={12} md={8}>
          {/* Zone Info */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card sx={{ mb: 3 }}>
              <CardContent sx={{ p: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Box>
                    <Typography variant="h6" fontWeight={700}>{zone.name}</Typography>
                    <Stack direction="row" spacing={2} sx={{ mt: 0.5 }}>
                      <Stack direction="row" spacing={0.5} alignItems="center"><Layers sx={{ fontSize: 14, color: 'text.secondary' }} /><Typography variant="caption" color="text.secondary">{zone.floor}</Typography></Stack>
                      <Stack direction="row" spacing={0.5} alignItems="center"><LocationOn sx={{ fontSize: 14, color: 'text.secondary' }} /><Typography variant="caption" color="text.secondary">{zone.location}</Typography></Stack>
                    </Stack>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="h5" fontWeight={700} color="primary.main">{availableCount}/{zone.total}</Typography>
                    <Typography variant="caption" color="text.secondary">available</Typography>
                  </Box>
                </Stack>
                <LinearProgress variant="determinate" value={occupancyPercent} sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 3 } }} />
              </CardContent>
            </Card>
          </motion.div>

          {/* Legend */}
          <Stack direction="row" spacing={3} sx={{ mb: 2 }}>
            <Stack direction="row" spacing={0.5} alignItems="center"><Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: '#4caf50' }} /><Typography variant="caption">Available</Typography></Stack>
            <Stack direction="row" spacing={0.5} alignItems="center"><Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: '#f44336' }} /><Typography variant="caption">Occupied</Typography></Stack>
            <Stack direction="row" spacing={0.5} alignItems="center"><Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: 'primary.main' }} /><Typography variant="caption">Selected</Typography></Stack>
          </Stack>

          {/* Slot Grid */}
          <Card sx={{ p: 2.5, bgcolor: (t) => t.palette.mode === 'dark' ? '#333' : '#f9fafb', mb: 2 }}>
            {rows.map((row, ri) => (
              <Box key={ri}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, width: 20, color: 'text.secondary' }}>{row[0]?.row}</Typography>
                  {row.map(slot => {
                    const isSelected = selectedSlot === slot.id;
                    const isOccupied = slot.status === 'occupied';
                    return (
                      <Tooltip key={slot.id} title={`${slot.row}${slot.number}: ${isOccupied ? 'Occupied' : 'Available'}`} arrow>
                        <Box
                          onClick={() => !isOccupied && setSelectedSlot(slot.id)}
                          sx={{
                            width: { xs: 44, sm: 54 }, height: { xs: 56, sm: 68 }, borderRadius: 1.5,
                            border: '2px solid', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                            cursor: isOccupied ? 'not-allowed' : 'pointer', opacity: isOccupied ? 0.5 : 1,
                            borderColor: isSelected ? 'primary.main' : isOccupied ? '#f44336' : '#4caf50',
                            bgcolor: isSelected ? 'rgba(255,107,53,0.08)' : isOccupied ? 'rgba(244,67,54,0.05)' : 'rgba(76,175,80,0.05)',
                            transition: '0.2s', '&:hover': { transform: isOccupied ? 'none' : 'scale(1.05)' },
                          }}
                        >
                          <DirectionsCar sx={{ fontSize: { xs: 18, sm: 22 }, color: isSelected ? 'primary.main' : isOccupied ? '#f44336' : '#4caf50' }} />
                          <Typography variant="caption" sx={{ fontSize: '0.6rem', fontWeight: 600 }}>{slot.row}{slot.number}</Typography>
                        </Box>
                      </Tooltip>
                    );
                  })}
                </Box>
                {ri % 2 === 1 && ri < rows.length - 1 && (
                  <Box sx={{ height: 16, mx: 3, my: 1, borderRadius: 1, bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.55rem', letterSpacing: 2 }}>LANE</Typography>
                  </Box>
                )}
              </Box>
            ))}
          </Card>
        </Grid>

        {/* Right: Booking Form */}
        <Grid item xs={12} md={4}>
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            <Card sx={{ position: { md: 'sticky' }, top: { md: 80 } }}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Book Your Slot</Typography>

                {selectedSlot && <Chip label={`Selected: ${selectedSlot.replace('slot-', 'Slot ')}`} color="primary" variant="outlined" size="small" sx={{ mb: 2, fontWeight: 600 }} />}

                <Stack spacing={2}>
                  {/* Date — no past dates */}
                  <TextField
                    label="Date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    fullWidth
                    size="small"
                    InputLabelProps={{ shrink: true }}
                    inputProps={{ min: today }}
                  />

                  {/* Start Time — no past times for today */}
                  <TextField
                    label="Start Time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    fullWidth
                    size="small"
                    InputLabelProps={{ shrink: true }}
                    inputProps={{ min: isToday ? minTime : undefined, step: 1800 }}
                    InputProps={{ startAdornment: <AccessTime sx={{ mr: 1, fontSize: 18, color: 'text.secondary' }} /> }}
                  />

                  {/* End Time */}
                  <TextField
                    label="End Time"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    fullWidth
                    size="small"
                    InputLabelProps={{ shrink: true }}
                    inputProps={{ min: startTime || undefined, step: 1800 }}
                    InputProps={{ startAdornment: <AccessTime sx={{ mr: 1, fontSize: 18, color: 'text.secondary' }} /> }}
                  />
                </Stack>

                {/* Time error */}
                {timeError && <Alert severity="error" sx={{ mt: 2, borderRadius: 2, py: 0.5 }}>{timeError}</Alert>}

                {/* Cost Breakdown */}
                {costDetails && !timeError && (
                  <Card variant="outlined" sx={{ mt: 2, p: 2, borderRadius: 2, bgcolor: (t) => t.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#f9fafb' }}>
                    <Typography variant="caption" fontWeight={700} sx={{ mb: 1, display: 'block' }}>Cost Breakdown</Typography>
                    <Stack spacing={0.8}>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="caption" color="text.secondary">Duration</Typography>
                        <Typography variant="caption" fontWeight={600}>{costDetails.durationText}</Typography>
                      </Stack>

                      {!costDetails.isNormalOnly && (
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="caption" color="text.secondary">Peak ({costDetails.peakMins} min × ₹{costDetails.perMinPeak}/min)</Typography>
                          <Typography variant="caption" fontWeight={500}>₹{costDetails.peakCost}</Typography>
                        </Stack>
                      )}

                      {!costDetails.isPeakOnly && (
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="caption" color="text.secondary">Normal ({costDetails.normalMins} min × ₹{costDetails.perMinNormal}/min)</Typography>
                          <Typography variant="caption" fontWeight={500}>₹{costDetails.normalCost}</Typography>
                        </Stack>
                      )}

                      <Divider sx={{ my: 0.5 }} />
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" fontWeight={700}>Total</Typography>
                        <Typography variant="h6" fontWeight={700} color="primary.main">₹{costDetails.totalCost}</Typography>
                      </Stack>
                    </Stack>
                  </Card>
                )}

                {/* Confirm Button */}
                <Button
                  variant="contained"
                  fullWidth
                  size="large"
                  disabled={!canConfirm || confirming}
                  onClick={handleConfirm}
                  endIcon={!confirming && <ArrowForward />}
                  sx={{ mt: 2.5, py: 1.5, borderRadius: 2, fontWeight: 700 }}
                >
                  {confirming ? <CircularProgress size={22} sx={{ color: '#fff' }} /> : `Pay ₹${costDetails?.totalCost || 0} & Book`}
                </Button>

                {/* Cancellation Policy */}
                <Accordion elevation={0} sx={{ mt: 2, border: '1px solid', borderColor: 'divider', borderRadius: '12px !important', '&:before': { display: 'none' }, overflow: 'hidden' }}>
                  <AccordionSummary expandIcon={<ExpandMore />} sx={{ px: 2, minHeight: 40 }}>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Info sx={{ fontSize: 14, color: 'primary.main' }} />
                      <Typography variant="caption" fontWeight={600}>Cancellation Policy</Typography>
                    </Stack>
                  </AccordionSummary>
                  <AccordionDetails sx={{ px: 2, pt: 0 }}>
                    <Table size="small">
                      <TableBody>
                        {getCancellationTiers().map(tier => (
                          <TableRow key={tier.label} sx={{ '& td': { border: 0, py: 0.5, px: 0.5 } }}>
                            <TableCell><Typography variant="caption">{tier.label}</Typography></TableCell>
                            <TableCell align="right">
                              <Chip label={tier.penalty ? '0% + Penalty' : `${tier.percent}%`} size="small" sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20, bgcolor: tier.percent === 100 ? 'rgba(0,201,167,0.1)' : tier.percent >= 50 ? 'rgba(255,193,7,0.1)' : 'rgba(255,68,68,0.1)', color: tier.percent === 100 ? '#00c9a7' : tier.percent >= 50 ? '#ffc107' : '#ff4444' }} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </AccordionDetails>
                </Accordion>
              </CardContent>
            </Card>
          </motion.div>
        </Grid>
      </Grid>

      {/* BOOKING CONFIRMATION MODAL */}
      <Dialog open={showConfirmation} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3, textAlign: 'center', p: 2 } }}>
        <DialogContent>
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <CheckCircle sx={{ fontSize: 64, color: '#00c9a7', mb: 2 }} />
            <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Booking Confirmed!</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Your parking slot has been reserved.</Typography>

            {/* Booking ID */}
            <Card variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
              <Typography variant="caption" color="text.secondary">Booking ID</Typography>
              <Stack direction="row" justifyContent="center" alignItems="center" spacing={1}>
                <Typography variant="h6" fontWeight={700} sx={{ fontFamily: 'monospace' }}>{bookingId}</Typography>
                <IconButton size="small" onClick={handleCopyId}><ContentCopy sx={{ fontSize: 16 }} /></IconButton>
              </Stack>
            </Card>

            {/* Details */}
            <Stack spacing={1} sx={{ textAlign: 'left', px: 2, mb: 3 }}>
              <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Zone</Typography><Typography variant="caption" fontWeight={600}>{zone.name}</Typography></Stack>
              <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Slot</Typography><Typography variant="caption" fontWeight={600}>{selectedSlot?.replace('slot-', 'Slot #')}</Typography></Stack>
              <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Date</Typography><Typography variant="caption" fontWeight={600}>{date}</Typography></Stack>
              <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Time</Typography><Typography variant="caption" fontWeight={600}>{startTime} – {endTime}</Typography></Stack>
              <Divider />
              <Stack direction="row" justifyContent="space-between"><Typography variant="body2" fontWeight={700}>Amount</Typography><Typography variant="body2" fontWeight={700} color="primary.main">₹{costDetails?.totalCost}</Typography></Stack>
            </Stack>

            <Button variant="contained" fullWidth onClick={() => navigate(`/qr-pass/${bookingId}`)} sx={{ borderRadius: 2, py: 1.2, fontWeight: 600, textTransform: 'none', mb: 1 }}>View QR Pass</Button>
            <Button variant="outlined" fullWidth onClick={() => navigate('/bookings')} sx={{ borderRadius: 2, textTransform: 'none', mb: 2 }}>Go to My Bookings</Button>

            {/* Info: How to use at entry */}
            <Alert severity="info" sx={{ borderRadius: 2, textAlign: 'left' }}>
              <Typography variant="caption" fontWeight={600} sx={{ display: 'block', mb: 0.5 }}>At the parking gate:</Typography>
              <Typography variant="caption" color="text.secondary">• <strong>QR Code</strong> — Show your QR Pass to scan at entry/exit</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>• <strong>Booking ID</strong> — Keep it saved as a backup reference</Typography>
            </Alert>
          </motion.div>
        </DialogContent>
      </Dialog>
    </Box>
  );
}

export default SlotBooking;
