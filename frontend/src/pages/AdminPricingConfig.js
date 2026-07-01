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
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Stack,
  Divider,
  Chip,
  InputAdornment,
  CircularProgress,
} from '@mui/material';
import {
  Save,
  TrendingUp,
  Gavel,
  History,
  Policy,
} from '@mui/icons-material';

// Penalty and refund defaults
const initialPenalties = {
  overstayPerHour: 75,
};

const initialRefundPolicy = [
  { id: 1, label: 'More than 2 hours before', percent: 85 },
  { id: 2, label: '1–2 hours before', percent: 60 },
  { id: 3, label: '30 min – 1 hour before', percent: 30 },
  { id: 4, label: 'Less than 30 minutes before', percent: 0 },
];

// Pricing history will be fetched from API in the future
const pricingHistory = [];

function AdminPricingConfig() {
  const [pricing, setPricing] = useState([]);
  const [penalties, setPenalties] = useState(initialPenalties);
  const [refundPolicy, setRefundPolicy] = useState(initialRefundPolicy);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadPricing(); }, []);

  const loadPricing = async () => {
    try {
      // Always load zones first to get zone names and rates
      const zonesRes = await api.get('/zones');
      const zones = zonesRes.data.zones || [];

      // Try to load pricing rules
      let pricingData = [];
      try {
        const pricingRes = await api.get('/pricing');
        pricingData = pricingRes.data.pricing || pricingRes.data.pricing_rules || [];
      } catch (e) { /* pricing table might be empty */ }

      // Build pricing table from zones, enriched with saved rules (saved takes priority)
      const pricingMap = {};
      pricingData.forEach(p => {
        if (p.zoneId && !p.zoneId.startsWith('_system')) {
          pricingMap[p.zoneId] = p;
        }
      });

      // Load saved penalty config
      const penaltyRule = pricingData.find(p => p.zoneId === '_system_penalties');
      if (penaltyRule) {
        setPenalties({ overstayPerHour: Number(penaltyRule.peakRate || 75) });
      }

      // Load saved refund policy
      const refundRule = pricingData.find(p => p.zoneId === '_system_refund_policy');
      if (refundRule) {
        setRefundPolicy([
          { id: 1, label: 'More than 2 hours before', percent: Number(refundRule.normalRate || 85) },
          { id: 2, label: '1–2 hours before', percent: Number(refundRule.peakRate || 60) },
          { id: 3, label: '30 min – 1 hour before', percent: Number(refundRule.weekendRate || 30) },
          { id: 4, label: 'Less than 30 minutes before', percent: Number(refundRule.peakStart || 0) },
        ]);
      }

      setPricing(zones.map(z => {
        const saved = pricingMap[z.zoneId] || {};
        const zoneRate = z.hourlyRate || z.hourly_rate || 30;
        // Use saved pricing if exists, otherwise derive from zone's hourly_rate
        const normalRate = saved.normalRate !== undefined ? Number(saved.normalRate) : zoneRate;
        const peakRate = saved.peakRate !== undefined ? Number(saved.peakRate) : Math.round(zoneRate * 1.5);
        const weekendRate = saved.weekendRate !== undefined ? Number(saved.weekendRate) : Math.round(zoneRate * 1.2);
        return {
          zoneId: z.zoneId,
          zoneName: z.zoneName || z.zone_name || `Zone ${z.zoneId}`,
          normalRate,
          peakRate,
          weekendRate,
          peakStart: saved.peakStart || '09:00',
          peakEnd: saved.peakEnd || '18:00',
        };
      }).sort((a, b) => a.zoneName.localeCompare(b.zoneName)));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleRateChange = (zoneId, field, value) => {
    setPricing(prev => prev.map(z => z.zoneId === zoneId ? { ...z, [field]: field.includes('Rate') ? (value === '' ? '' : +value) : value } : z));
  };

  const handleSaveRates = async () => {
    setSaving(true);
    try {
      // Save pricing for each zone individually AND update the zone's hourly_rate
      const promises = pricing.map(zone =>
        Promise.all([
          // Save pricing rules
          api.post('/pricing', {
            zone_id: zone.zoneId,
            normal_rate: zone.normalRate,
            peak_rate: zone.peakRate,
            weekend_rate: zone.weekendRate,
            peak_start: zone.peakStart,
            peak_end: zone.peakEnd,
          }),
          // Also update the zone's hourly_rate so it reflects on zone pages
          api.put('/zones', {
            zone_id: zone.zoneId,
            hourly_rate: zone.normalRate,
          }),
        ])
      );
      await Promise.all(promises);
      toast.success('Zone rates saved and applied across all pages');
      // Reload to confirm saved data
      loadPricing();
    } catch (e) {
      console.error(e);
      toast.error('Failed to save rates');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePenalties = async () => {
    setSaving(true);
    try {
      await api.post('/pricing', {
        zone_id: '_system_penalties',
        normal_rate: 0,
        peak_rate: penalties.overstayPerHour,
        weekend_rate: 0,
        peak_start: '00:00',
        peak_end: '23:59',
      });
      toast.success('Overstay rate saved');
    } catch (e) {
      console.error(e);
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePolicy = async () => {
    setSaving(true);
    try {
      await api.post('/pricing', {
        zone_id: '_system_refund_policy',
        normal_rate: refundPolicy[0].percent,
        peak_rate: refundPolicy[1].percent,
        weekend_rate: refundPolicy[2].percent,
        peak_start: String(refundPolicy[3].percent),
        peak_end: '0',
      });
      toast.success('Refund policy saved');
    } catch (e) {
      console.error(e);
      toast.error('Failed to save policy');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Pricing Configuration</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
          Set rates for each zone. Changes apply immediately to new bookings.
        </Typography>
      </motion.div>

      {/* SECTION 1: Zone Rate Table */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card sx={{ mb: 4 }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
              <TrendingUp color="primary" />
              <Typography variant="subtitle1" fontWeight={700}>Zone Rates</Typography>
            </Stack>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                    <TableCell>Zone</TableCell>
                    <TableCell align="center">Normal (₹/hr)</TableCell>
                    <TableCell align="center">Peak (₹/hr)</TableCell>
                    <TableCell align="center">Weekend (₹/hr)</TableCell>
                    <TableCell align="center">Peak Hours</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pricing.map((zone) => (
                    <TableRow key={zone.zoneId} sx={{ '&:hover': { bgcolor: 'action.hover' } }}>
                      <TableCell><Typography variant="body2" fontWeight={600}>{zone.zoneName}</Typography></TableCell>
                      <TableCell align="center">
                        <TextField size="small" type="number" value={zone.normalRate} onChange={(e) => handleRateChange(zone.zoneId, 'normalRate', e.target.value)} sx={{ width: 80 }} InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
                      </TableCell>
                      <TableCell align="center">
                        <TextField size="small" type="number" value={zone.peakRate} onChange={(e) => handleRateChange(zone.zoneId, 'peakRate', e.target.value)} sx={{ width: 80 }} InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
                      </TableCell>
                      <TableCell align="center">
                        <TextField size="small" type="number" value={zone.weekendRate} onChange={(e) => handleRateChange(zone.zoneId, 'weekendRate', e.target.value)} sx={{ width: 80 }} InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
                      </TableCell>
                      <TableCell align="center">
                        <Stack direction="row" spacing={0.5} justifyContent="center">
                          <TextField size="small" type="time" value={zone.peakStart} onChange={(e) => handleRateChange(zone.zoneId, 'peakStart', e.target.value)} sx={{ width: 95 }} InputLabelProps={{ shrink: true }} />
                          <Typography variant="caption" sx={{ alignSelf: 'center' }}>–</Typography>
                          <TextField size="small" type="time" value={zone.peakEnd} onChange={(e) => handleRateChange(zone.zoneId, 'peakEnd', e.target.value)} sx={{ width: 95 }} InputLabelProps={{ shrink: true }} />
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary">Last updated: July 20, 2025 by admin@amazon.com</Typography>
              <Button variant="contained" startIcon={<Save />} onClick={handleSaveRates} disabled={saving} sx={{ borderRadius: 2, textTransform: 'none' }}>
                {saving ? 'Saving...' : 'Save All Changes'}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </motion.div>

      {/* SECTION 2: Penalty Policy */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card sx={{ mb: 4 }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
              <Gavel color="error" />
              <Typography variant="subtitle1" fontWeight={700}>Penalty Policy</Typography>
            </Stack>

            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Overstay Rate"
                  type="number"
                  value={penalties.overstayPerHour}
                  onChange={(e) => setPenalties({ ...penalties, overstayPerHour: +e.target.value })}
                  fullWidth
                  size="small"
                  InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment>, endAdornment: <InputAdornment position="end">/hr</InputAdornment> }}
                  helperText="Charged per minute (rate/60) for every minute user stays beyond booked time"
                />
              </Grid>
              <Grid item xs={12}>
                <Box sx={{ p: 2.5, bgcolor: 'action.hover', borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Penalty Calculation Policy</Typography>

                  <Typography variant="caption" fontWeight={600} color="error.main" sx={{ display: 'block', mb: 1 }}>Overstay Penalty (per minute, per zone):</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5, mb: 0.5 }}>
                    • Rate: ₹{penalties.overstayPerHour}/hr = ₹{(penalties.overstayPerHour / 60).toFixed(2)}/min
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5, mb: 0.5 }}>
                    • Charged from the moment booking end time passes until the user exits
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5, mb: 1.5 }}>
                    • Example: 45 min overstay = 45 × ₹{(penalties.overstayPerHour / 60).toFixed(2)} = ₹{(45 * penalties.overstayPerHour / 60).toFixed(0)} penalty
                  </Typography>

                  <Typography variant="caption" fontWeight={600} color="warning.main" sx={{ display: 'block', mb: 1 }}>No-Show Policy:</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5, mb: 0.5 }}>
                    • If user doesn't check in within 30 min of start time, booking is marked as no-show
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5, mb: 1.5 }}>
                    • No-show penalty: ₹{(penalties.overstayPerHour * 0.67).toFixed(0)} flat (configurable, deducted from wallet)
                  </Typography>

                  <Typography variant="caption" fontWeight={600} color="info.main" sx={{ display: 'block', mb: 1 }}>Early Entry (per minute, per zone):</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5, mb: 0.5 }}>
                    • Within 15 min of start: Free grace period (no charge)
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5, mb: 0.5 }}>
                    • More than 15 min early: Charged at zone's hourly rate per minute for extra early time
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 1.5 }}>
                    • Rate uses the zone's normal hourly rate (₹/hr ÷ 60 = per-minute charge)
                  </Typography>
                </Box>
              </Grid>
            </Grid>

            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="contained" color="error" startIcon={<Save />} onClick={handleSavePenalties} disabled={saving} sx={{ borderRadius: 2, textTransform: 'none' }}>
                {saving ? 'Saving...' : 'Save Penalties'}
              </Button>
            </Box>
          </CardContent>
        </Card>
      </motion.div>

      {/* SECTION 3: Cancellation Refund Policy */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <Card sx={{ mb: 4 }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
              <Policy color="primary" />
              <Typography variant="subtitle1" fontWeight={700}>Cancellation Refund Policy</Typography>
            </Stack>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                    <TableCell>Time Before Booking Start</TableCell>
                    <TableCell align="center">Refund Percentage</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {refundPolicy.map((tier) => (
                    <TableRow key={tier.id}>
                      <TableCell><Typography variant="body2">{tier.label}</Typography></TableCell>
                      <TableCell align="center">
                        <TextField
                          size="small"
                          type="number"
                          value={tier.percent}
                          onChange={(e) => setRefundPolicy(prev => prev.map(t => t.id === tier.id ? { ...t, percent: +e.target.value } : t))}
                          sx={{ width: 80 }}
                          InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                          inputProps={{ min: 0, max: 100 }}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="outlined" startIcon={<Save />} onClick={handleSavePolicy} sx={{ borderRadius: 2, textTransform: 'none' }}>Save Policy</Button>
            </Box>
          </CardContent>
        </Card>
      </motion.div>

      {/* SECTION 4: Pricing History */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
              <History color="primary" />
              <Typography variant="subtitle1" fontWeight={700}>Change History</Typography>
            </Stack>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                    <TableCell>Date</TableCell>
                    <TableCell>Zone</TableCell>
                    <TableCell>What Changed</TableCell>
                    <TableCell>Old Value</TableCell>
                    <TableCell>New Value</TableCell>
                    <TableCell>Changed By</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pricingHistory.map((entry, i) => (
                    <TableRow key={entry.id} sx={{ bgcolor: i % 2 === 0 ? 'transparent' : 'action.hover' }}>
                      <TableCell><Typography variant="caption">{entry.date}</Typography></TableCell>
                      <TableCell><Typography variant="body2" fontWeight={500}>{entry.zone}</Typography></TableCell>
                      <TableCell><Typography variant="caption">{entry.field}</Typography></TableCell>
                      <TableCell><Chip label={entry.oldValue} size="small" sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }} /></TableCell>
                      <TableCell><Chip label={entry.newValue} size="small" color="primary" sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }} /></TableCell>
                      <TableCell><Typography variant="caption" color="text.secondary">{entry.changedBy}</Typography></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      </motion.div>
    </Box>
  );
}

export default AdminPricingConfig;
