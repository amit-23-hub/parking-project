import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import api from '../services/api';
import {
  Box,
  Typography,
  Chip,
  Paper,
  Stack,
  Tooltip,
} from '@mui/material';
import { CircularProgress } from '@mui/material';
import { FiberManualRecord } from '@mui/icons-material';

// Generate slots array from zone data
function generateZoneSlotsFromData(zone) {
  const total = zone.totalSlots || 20;
  const available = zone.available || total;
  const occupied = total - available;
  const slots = Array.from({ length: total }, () => 'available');
  const indices = [...Array(total).keys()];
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  for (let i = 0; i < Math.min(occupied, total); i++) slots[indices[i]] = 'occupied';
  return slots;
}

const STATUS_COLORS = {
  available: '#4caf50',
  reserved: '#ff9800',
  occupied: '#f44336',
};

function AdminOccupancyHeatmap() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(Date.now());

  const loadZones = async () => {
    try {
      const res = await api.get('/zones');
      const zonesData = (res.data.zones || [])
        .map(z => ({
          ...z,
          name: z.zone_name || z.zoneName || z.name || `Zone ${z.zoneId}`,
          totalSlots: z.total_slots || z.totalSlots || 20,
          available: z.available_slots || z.availableSlots || z.available || 0,
          slots: generateZoneSlotsFromData({
            totalSlots: z.total_slots || z.totalSlots || 20,
            available: z.available_slots || z.availableSlots || z.available || 0,
          }),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
      setZones(zonesData);
      setLastUpdated(Date.now());
      setSecondsAgo(0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadZones(); }, []);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadZones();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Update seconds ticker
  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsAgo(Math.floor((Date.now() - lastUpdated) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [lastUpdated]);

  // Totals
  const totalSlotCount = zones.reduce((sum, z) => sum + (z.slots?.length || 0), 0);
  const totalCapacity = totalSlotCount;
  const totalOccupied = zones.reduce((sum, z) => sum + (z.slots?.filter(s => s === 'occupied').length || 0), 0);
  const totalReserved = zones.reduce((sum, z) => sum + (z.slots?.filter(s => s === 'reserved').length || 0), 0);
  const totalAvailable = totalCapacity - totalOccupied - totalReserved;
  const occupancyPercent = totalCapacity > 0 ? Math.round(((totalOccupied + totalReserved) / totalCapacity) * 100) : 0;

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" fontWeight={700}>Occupancy Heatmap</Typography>
            <Typography variant="body2" color="text.secondary">
              Real-time slot-level view across all zones
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Chip
              icon={<FiberManualRecord sx={{ fontSize: 10, animation: 'pulse 1.5s infinite' }} />}
              label="Live"
              color="error"
              size="small"
              variant="outlined"
              sx={{ fontWeight: 600, '& .MuiChip-icon': { color: '#f44336' } }}
            />
            <Typography variant="caption" color="text.secondary">
              Updated {secondsAgo}s ago
            </Typography>
          </Stack>
        </Box>
      </motion.div>

      {/* Stats Bar */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
          <Chip label={`Total Capacity: ${totalCapacity}`} sx={{ fontWeight: 600, py: 2.5, px: 1, bgcolor: 'rgba(26,35,126,0.08)', color: '#1a237e' }} />
          <Chip label={`Occupied: ${totalOccupied}`} sx={{ fontWeight: 600, py: 2.5, px: 1, bgcolor: 'rgba(244,67,54,0.08)', color: '#f44336' }} />
          <Chip label={`Reserved: ${totalReserved}`} sx={{ fontWeight: 600, py: 2.5, px: 1, bgcolor: 'rgba(255,152,0,0.08)', color: '#ff9800' }} />
          <Chip label={`Available: ${totalAvailable}`} sx={{ fontWeight: 600, py: 2.5, px: 1, bgcolor: 'rgba(76,175,80,0.08)', color: '#4caf50' }} />
          <Chip label={`Occupancy: ${occupancyPercent}%`} sx={{ fontWeight: 700, py: 2.5, px: 1, bgcolor: occupancyPercent >= 80 ? 'rgba(244,67,54,0.1)' : 'rgba(255,152,0,0.1)', color: occupancyPercent >= 80 ? '#f44336' : '#ff9800' }} />
        </Stack>
      </motion.div>

      {/* Legend */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
        <Stack direction="row" spacing={3} sx={{ mb: 4 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Box sx={{ width: 18, height: 18, borderRadius: 0.5, bgcolor: STATUS_COLORS.available }} />
            <Typography variant="body2" fontWeight={500}>Available</Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <Box sx={{ width: 18, height: 18, borderRadius: 0.5, bgcolor: STATUS_COLORS.reserved }} />
            <Typography variant="body2" fontWeight={500}>Reserved</Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <Box sx={{ width: 18, height: 18, borderRadius: 0.5, bgcolor: STATUS_COLORS.occupied }} />
            <Typography variant="body2" fontWeight={500}>Occupied</Typography>
          </Stack>
        </Stack>
      </motion.div>

      {/* Heatmap Grid */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
          <Stack spacing={2}>
            {zones.map((zone) => {
              const zoneSlotCount = zone.slots?.length || 20;
              const occupied = zone.slots?.filter(s => s === 'occupied').length || 0;
              const reserved = zone.slots?.filter(s => s === 'reserved').length || 0;
              const zoneOccPercent = zoneSlotCount > 0 ? Math.round(((occupied + reserved) / zoneSlotCount) * 100) : 0;

              return (
                <motion.div
                  key={zone.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: { xs: 'flex-start', sm: 'center' },
                      flexDirection: { xs: 'column', sm: 'row' },
                      gap: { xs: 1, sm: 2 },
                      p: 2,
                      borderRadius: 2,
                      bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#fafbfc',
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    {/* Zone label */}
                    <Box sx={{ minWidth: 180, flexShrink: 0 }}>
                      <Typography variant="body1" fontWeight={700}>{zone.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {zone.floor} · {zoneOccPercent}% full
                      </Typography>
                    </Box>

                    {/* Slot tiles */}
                    <Box
                      sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 0.6,
                        flex: 1,
                      }}
                    >
                      {zone.slots.map((status, i) => (
                        <Tooltip
                          key={i}
                          title={`Slot ${i + 1}: ${status.charAt(0).toUpperCase() + status.slice(1)}`}
                          arrow
                          placement="top"
                        >
                          <motion.div
                            animate={{ backgroundColor: STATUS_COLORS[status] }}
                            transition={{ duration: 0.5 }}
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 4,
                              backgroundColor: STATUS_COLORS[status],
                              cursor: 'default',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Typography
                              variant="caption"
                              sx={{ fontSize: '0.6rem', color: '#fff', fontWeight: 600, lineHeight: 1 }}
                            >
                              {i + 1}
                            </Typography>
                          </motion.div>
                        </Tooltip>
                      ))}
                    </Box>

                    {/* Zone occupancy chip */}
                    <Chip
                      label={`${occupied + reserved}/${zoneSlotCount}`}
                      size="small"
                      sx={{
                        fontWeight: 700,
                        minWidth: 55,
                        bgcolor: zoneOccPercent >= 80 ? 'rgba(244,67,54,0.1)' : zoneOccPercent >= 50 ? 'rgba(255,152,0,0.1)' : 'rgba(76,175,80,0.1)',
                        color: zoneOccPercent >= 80 ? '#f44336' : zoneOccPercent >= 50 ? '#ff9800' : '#4caf50',
                      }}
                    />
                  </Box>
                </motion.div>
              );
            })}
          </Stack>
        </Paper>
      </motion.div>

      {/* Pulse animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </Box>
  );
}

export default AdminOccupancyHeatmap;
