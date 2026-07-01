import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Stack,
  Chip,
} from '@mui/material';
import {
  PieChartRounded,
  CurrencyRupee,
  NotificationsActive,
  FiberManualRecord,
} from '@mui/icons-material';
import api from '../services/api';

/**
 * Floating admin quick stats widget.
 * Shows live occupancy, today's revenue, and active alerts — from real API data.
 */
function AdminQuickStats() {
  const [stats, setStats] = useState({
    occupancy: 0,
    revenueToday: 0,
    activeAlerts: 0,
  });

  const loadStats = async () => {
    try {
      const [zonesRes, bookingsRes] = await Promise.all([
        api.get('/zones'),
        api.get('/bookings', { params: { user_id: 'all' } }),
      ]);

      const zones = zonesRes.data.zones || [];
      const bookings = bookingsRes.data.bookings || [];

      // Calculate occupancy
      const totalSlots = zones.reduce((sum, z) => sum + (z.totalSlots || z.total_slots || 0), 0);
      const totalAvailable = zones.reduce((sum, z) => sum + (z.availableSlots || z.available_slots || 0), 0);
      const occupancy = totalSlots > 0 ? Math.round(((totalSlots - totalAvailable) / totalSlots) * 100) : 0;

      // Today's revenue from bookings
      const today = new Date().toISOString().split('T')[0];
      const todayBookings = bookings.filter(b => (b.createdAt || '').startsWith(today));
      const revenueToday = todayBookings.reduce((sum, b) => sum + Number(b.amount || b.cost || 0), 0);

      // Active alerts (no-show + overstay from today)
      const activeAlerts = bookings.filter(b => b.status === 'no-show' || b.overstayPenalty).length;

      setStats({ occupancy, revenueToday: Math.round(revenueToday), activeAlerts });
    } catch (e) {
      // Keep previous stats on error
    }
  };

  useEffect(() => {
    loadStats();
    // Refresh every 30 seconds
    const interval = setInterval(loadStats, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 1300,
        bgcolor: 'background.paper',
        borderRadius: 3,
        border: '1px solid',
        borderColor: 'divider',
        boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
        p: 2,
        minWidth: 200,
      }}
    >
      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 1.5 }}>
        <FiberManualRecord sx={{ fontSize: 8, color: '#4caf50', animation: 'pulse 1.5s infinite' }} />
        <Typography variant="caption" fontWeight={600} color="text.secondary">
          Live Stats
        </Typography>
      </Stack>

      <Stack spacing={1.2}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" spacing={0.5} alignItems="center">
            <PieChartRounded sx={{ fontSize: 14, color: 'primary.main' }} />
            <Typography variant="caption" color="text.secondary">Occupancy</Typography>
          </Stack>
          <Chip
            label={`${stats.occupancy}%`}
            size="small"
            sx={{
              height: 20,
              fontSize: '0.65rem',
              fontWeight: 700,
              bgcolor: stats.occupancy >= 80 ? 'rgba(244,67,54,0.1)' : 'rgba(76,175,80,0.1)',
              color: stats.occupancy >= 80 ? '#f44336' : '#4caf50',
            }}
          />
        </Stack>

        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" spacing={0.5} alignItems="center">
            <CurrencyRupee sx={{ fontSize: 14, color: '#4caf50' }} />
            <Typography variant="caption" color="text.secondary">Revenue</Typography>
          </Stack>
          <Typography variant="caption" fontWeight={700}>₹{stats.revenueToday.toLocaleString()}</Typography>
        </Stack>

        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" spacing={0.5} alignItems="center">
            <NotificationsActive sx={{ fontSize: 14, color: '#ff9800' }} />
            <Typography variant="caption" color="text.secondary">Alerts</Typography>
          </Stack>
          <Chip
            label={stats.activeAlerts}
            size="small"
            color={stats.activeAlerts > 0 ? 'warning' : 'default'}
            sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700 }}
          />
        </Stack>
      </Stack>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </Box>
  );
}

export default AdminQuickStats;
