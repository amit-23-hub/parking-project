import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Stack,
  Chip,
  LinearProgress,
  CircularProgress,
  Button,
} from '@mui/material';
import {
  LocalParking,
  Layers,
  CurrencyRupee,
} from '@mui/icons-material';
import api from '../services/api';

const zoneColors = ['#1a237e', '#0097a7', '#ff9800', '#7b1fa2', '#4caf50', '#f44336'];

function ZoneSelection() {
  const navigate = useNavigate();
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadZones = async () => {
      try {
        const [zonesRes, pricingRes] = await Promise.all([
          api.get('/zones'),
          api.get('/pricing').catch(() => ({ data: { pricing: [] } })),
        ]);

        const pricingMap = {};
        (pricingRes.data.pricing || []).forEach(p => {
          if (p.zoneId && !p.zoneId.startsWith('_system')) pricingMap[p.zoneId] = p;
        });

        setZones((zonesRes.data.zones || []).map((z, i) => {
          const rate = z.hourlyRate || z.hourly_rate || 30;
          const pricing = pricingMap[z.zoneId] || {};
          return {
            zoneId: z.zoneId,
            name: z.zoneName || z.zone_name || `Zone ${z.zoneId}`,
            floor: z.floor || '-',
            total: z.totalSlots || z.total_slots || 0,
            available: z.availableSlots || z.available_slots || 0,
            rate: pricing.normalRate !== undefined ? Number(pricing.normalRate) : rate,
            peakRate: pricing.peakRate !== undefined ? Number(pricing.peakRate) : Math.round(rate * 1.5),
            status: z.status || 'Active',
            location: z.location || '',
            color: zoneColors[i % zoneColors.length],
          };
        }).filter(z => z.status === 'Active').sort((a, b) => a.name.localeCompare(b.name)));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadZones();
  }, []);

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Select a Zone</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Choose a parking zone to book your slot</Typography>
      </motion.div>

      <Grid container spacing={2}>
        {zones.map((zone, i) => {
          const occupancy = zone.total > 0 ? Math.round(((zone.total - zone.available) / zone.total) * 100) : 0;
          const isFull = zone.available === 0;

          return (
            <Grid item xs={12} sm={6} md={4} key={zone.zoneId}>
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card
                  sx={{
                    cursor: isFull ? 'not-allowed' : 'pointer',
                    opacity: isFull ? 0.6 : 1,
                    height: '100%',
                    border: '1px solid',
                    borderColor: 'divider',
                    transition: 'all 0.2s',
                    '&:hover': isFull ? {} : { borderColor: 'primary.main', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', transform: 'translateY(-2px)' },
                  }}
                  onClick={() => !isFull && navigate(`/booking/${zone.zoneId}`)}
                >
                  <CardContent sx={{ p: 2.5 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
                      <Box>
                        <Typography variant="body1" fontWeight={700}>{zone.name}</Typography>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Layers sx={{ fontSize: 12, color: 'text.secondary' }} />
                          <Typography variant="caption" color="text.secondary">{zone.floor}</Typography>
                        </Stack>
                      </Box>
                      <Chip
                        label={isFull ? 'Full' : `${zone.available} free`}
                        size="small"
                        color={isFull ? 'error' : 'success'}
                        sx={{ fontWeight: 600, fontSize: '0.65rem' }}
                      />
                    </Stack>

                    {/* Occupancy bar */}
                    <Box sx={{ mb: 1.5 }}>
                      <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.3 }}>
                        <Typography variant="caption" color="text.secondary">{zone.total - zone.available}/{zone.total} occupied</Typography>
                        <Typography variant="caption" fontWeight={600}>{occupancy}%</Typography>
                      </Stack>
                      <LinearProgress variant="determinate" value={occupancy} sx={{ height: 4, borderRadius: 2, bgcolor: 'action.hover' }} />
                    </Box>

                    {/* Rate */}
                    <Stack direction="row" spacing={1}>
                      <Chip icon={<CurrencyRupee sx={{ fontSize: 10 }} />} label={`₹${zone.rate}/hr`} size="small" variant="outlined" sx={{ fontSize: '0.6rem', height: 20 }} />
                      <Chip icon={<CurrencyRupee sx={{ fontSize: 10 }} />} label={`Peak ₹${zone.peakRate}/hr`} size="small" variant="outlined" sx={{ fontSize: '0.6rem', height: 20 }} />
                    </Stack>

                    {isFull && (
                      <Button
                        size="small"
                        color="warning"
                        variant="outlined"
                        fullWidth
                        onClick={(e) => { e.stopPropagation(); navigate(`/waitlist?zone=${zone.zoneId}`); }}
                        sx={{ mt: 1.5, borderRadius: 2, textTransform: 'none', fontSize: '0.75rem' }}
                      >
                        Join Waitlist
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </Grid>
          );
        })}
      </Grid>

      {zones.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <LocalParking sx={{ fontSize: 48, color: 'text.secondary', opacity: 0.3, mb: 1 }} />
          <Typography variant="body2" color="text.secondary">No zones available. Admin needs to create zones first.</Typography>
        </Box>
      )}
    </Box>
  );
}

export default ZoneSelection;
