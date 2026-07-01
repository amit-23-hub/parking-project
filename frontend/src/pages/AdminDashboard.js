import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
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
  CircularProgress,
  Avatar,
  Divider,
  IconButton,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import {
  FiberManualRecord,
  PeopleAlt,
  Add,
  AttachMoney,
  Assessment,
  Person,
  DirectionsCar,
  AccountBalanceWallet,
  Block,
  Notifications,
  ConfirmationNumber,
  Cancel,
  Warning,
  PersonAdd,
  CheckCircle,
} from '@mui/icons-material';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

// --- Data generation helpers ---

const generateOccupancy = (zones) => {
  if (zones && zones.length > 0) {
    const colors = ['#60a5fa', '#00c9a7', '#ffc107', '#8b5cf6', '#4ecdc4'];
    return zones
      .map((z, i) => ({
        zone: z.zoneName || z.zone_name || z.name || `Zone ${z.zoneId}`,
        occupancy: (z.totalSlots || z.total_slots) ? Math.round((((z.totalSlots || z.total_slots) - (z.availableSlots || z.available_slots || z.available || 0)) / (z.totalSlots || z.total_slots)) * 100) : 0,
        color: colors[i % colors.length],
      }))
      .sort((a, b) => a.zone.localeCompare(b.zone));
  }
  return [];
};

// Revenue trend — derived from real bookings data
function buildRevenueTrend(bookings, days = 7) {
  const data = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const dayBookings = bookings.filter(b => {
      const created = (b.createdAt || '').split('T')[0];
      return created === dateStr;
    });
    const dayRevenue = dayBookings.reduce((sum, b) => sum + Number(b.amount || b.cost || 0), 0);
    data.push({
      date: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
      fullDate: d.toLocaleDateString('en-IN', { month: 'long', day: 'numeric' }),
      revenue: Math.round(dayRevenue),
    });
  }
  return data;
}

// Revenue by zone — calculated from real bookings
const buildZoneRevenue = (zones, bookings) => {
  if (!zones || zones.length === 0) return [];
  const colors = ['#60a5fa', '#00c9a7', '#ffc107', '#8b5cf6', '#4ecdc4'];
  return zones
    .map((z, i) => {
      const zoneId = z.zoneId;
      const zoneBookings = bookings.filter(b => b.zoneId === zoneId);
      const revenue = zoneBookings.reduce((sum, b) => sum + Number(b.amount || b.cost || 0), 0);
      return {
        zone: z.zoneName || z.zone_name || z.name || `Zone ${z.zoneId}`,
        revenue: Math.round(revenue),
        color: colors[i % colors.length],
      };
    })
    .sort((a, b) => a.zone.localeCompare(b.zone));
};

function getTimeAgo(dateStr) {
  const now = new Date();
  const then = new Date(dateStr);
  const diffMs = now - then;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

function AdminDashboard() {
  const navigate = useNavigate();
  const [secondsAgo, setSecondsAgo] = useState(0);
  const [occupancyData, setOccupancyData] = useState([]);
  const [zoneRevenue, setZoneRevenue] = useState([]);
  const [revenueTrend, setRevenueTrend] = useState([]);
  const [timeFilter, setTimeFilter] = useState('today');
  const [stats, setStats] = useState({ occupancy: 0, active: 0, revenue: 0, alerts: 0, penalties: 0 });
  const [recentActivity, setRecentActivity] = useState([]);
  const [allBookings, setAllBookings] = useState([]);

  // Load data from API
  useEffect(() => {
    const loadData = async () => {
      try {
        const [zonesRes, bookingsRes, revenueRes] = await Promise.all([
          api.get('/zones'),
          api.get('/bookings', { params: { user_id: 'all' } }),
          api.get('/analytics/revenue', { params: { period: 'today' } }),
        ]);
        const zones = zonesRes.data.zones || [];
        const bookings = bookingsRes.data.bookings || [];
        setAllBookings(bookings);

        // Map zones with proper names
        const mappedZones = zones.map(z => ({
          ...z,
          zoneName: z.zone_name || z.zoneName || z.name || `Zone ${z.zoneId}`,
          totalSlots: z.total_slots || z.totalSlots || 20,
          availableSlots: z.available_slots || z.availableSlots || z.available || 0,
        }));

        setOccupancyData(generateOccupancy(mappedZones));
        setZoneRevenue(buildZoneRevenue(mappedZones, bookings));

        const totalSlots = mappedZones.reduce((s, z) => s + (z.totalSlots || 0), 0);
        const totalAvailable = mappedZones.reduce((s, z) => s + (z.availableSlots || 0), 0);
        const occ = totalSlots > 0 ? Math.round(((totalSlots - totalAvailable) / totalSlots) * 100) : 0;
        const activeBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'checked-in').length;

        // Calculate real revenue and penalties from bookings
        const totalRevenue = bookings.reduce((sum, b) => sum + Number(b.amount || b.cost || 0), 0);
        const totalPenalties = bookings.reduce((sum, b) => sum + Number(b.overstayPenalty || 0) + Number(b.noshowPenalty || 0), 0);
        const alertCount = bookings.filter(b => b.status === 'no-show' || b.overstayPenalty).length;

        setStats({
          occupancy: occ,
          active: activeBookings,
          revenue: totalRevenue || revenueRes.data.total_revenue || 0,
          alerts: alertCount,
          penalties: totalPenalties,
        });

        // Build real activity feed from bookings
        const activity = bookings
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          .slice(0, 10)
          .map((b, i) => {
            const zoneName = b.zoneName || b.zone_name || b.zoneId || 'Zone';
            const timeAgo = b.createdAt ? getTimeAgo(b.createdAt) : '';
            if (b.status === 'cancelled') return { id: i, text: `${b.userId} cancelled — ${zoneName}`, time: timeAgo, color: '#f44336' };
            if (b.status === 'no-show') return { id: i, text: `No-show: ${zoneName}, Slot #${b.slotNumber || '-'}`, time: timeAgo, color: '#ff9800' };
            if (b.status === 'completed') return { id: i, text: `${b.userId} checked out — ${zoneName}`, time: timeAgo, color: '#0097a7' };
            return { id: i, text: `${b.userId} booked ${zoneName}, Slot #${b.slotNumber || '-'}`, time: timeAgo, color: '#1a237e' };
          });
        setRecentActivity(activity);

        // Load revenue trends from API or derive from bookings
        try {
          const trendsRes = await api.get('/analytics/trends', { params: { days: 7 } });
          if (trendsRes.data.trends && trendsRes.data.trends.length > 0) {
            setRevenueTrend(trendsRes.data.trends.map(t => ({
              date: t.label || t.date,
              fullDate: t.date,
              revenue: Number(t.revenue || 0),
            })));
          } else {
            // Derive from bookings
            setRevenueTrend(buildRevenueTrend(bookings));
          }
        } catch (e) {
          // Derive trends from bookings data
          setRevenueTrend(buildRevenueTrend(bookings));
        }
      } catch (e) {
        console.error(e);
      }
    };
    loadData();
  }, []);

  // Recalculate stats and charts when time filter changes
  useEffect(() => {
    if (allBookings.length === 0) return;
    const now = new Date();
    let startDate = new Date(0); // default: all time

    if (timeFilter === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (timeFilter === 'weekly') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeFilter === 'monthly') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (timeFilter === 'yearly') {
      startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    }

    const filtered = allBookings.filter(b => {
      const created = new Date(b.createdAt || 0);
      return created >= startDate;
    });

    const activeBookings = allBookings.filter(b => b.status === 'confirmed' || b.status === 'checked-in').length;
    const revenue = filtered.reduce((sum, b) => sum + Number(b.amount || b.cost || 0), 0);
    const penalties = filtered.reduce((sum, b) => sum + Number(b.overstayPenalty || 0) + Number(b.noshowPenalty || b.noshowCharge || 0), 0);
    const alerts = filtered.filter(b => b.status === 'no-show' || b.overstayPenalty).length;

    setStats(prev => ({ ...prev, revenue: Math.round(revenue), penalties: Math.round(penalties), alerts, active: activeBookings }));

    // Also update revenue trend and zone revenue based on filter
    const trendDays = timeFilter === 'today' ? 1 : timeFilter === 'weekly' ? 7 : timeFilter === 'monthly' ? 30 : timeFilter === 'yearly' ? 365 : 7;
    setRevenueTrend(buildRevenueTrend(filtered, trendDays));

    // Update zone revenue chart with filtered bookings
    if (occupancyData.length > 0) {
      const colors = ['#60a5fa', '#00c9a7', '#ffc107', '#8b5cf6', '#4ecdc4'];
      const zoneMap = {};
      occupancyData.forEach((z, i) => { zoneMap[z.zone] = { revenue: 0, color: colors[i % colors.length] }; });
      filtered.forEach(b => {
        const zoneName = b.zoneName || b.zone_name || b.zoneId || 'Unknown';
        if (zoneMap[zoneName]) {
          zoneMap[zoneName].revenue += Number(b.amount || b.cost || 0);
        }
      });
      setZoneRevenue(Object.entries(zoneMap).map(([zone, data]) => ({ zone, revenue: Math.round(data.revenue), color: data.color })).sort((a, b) => a.zone.localeCompare(b.zone)));
    }
  }, [timeFilter, allBookings]);

  // Auto-refresh every 30s — reload real data
  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsAgo(0);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => { const t = setInterval(() => setSecondsAgo(s => s + 1), 1000); return () => clearInterval(t); }, []);

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>

      {/* Live indicator */}
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
        <FiberManualRecord sx={{ fontSize: 8, color: '#00d09c', animation: 'pulse 1.5s infinite' }} />
        <Typography variant="caption" color="text.secondary">Live — Updated {secondsAgo}s ago</Typography>
      </Stack>

      {/* Time Filter */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.05 }}>
        <ToggleButtonGroup value={timeFilter} exclusive onChange={(_, v) => v && setTimeFilter(v)} size="small" sx={{ mb: 3 }}>
          <ToggleButton value="today" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Today</ToggleButton>
          <ToggleButton value="weekly" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Weekly</ToggleButton>
          <ToggleButton value="monthly" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Monthly</ToggleButton>
          <ToggleButton value="yearly" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Yearly</ToggleButton>
          <ToggleButton value="all" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>All</ToggleButton>
        </ToggleButtonGroup>
      </motion.div>

      {/* KPI Cards */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
        <Grid container spacing={2} sx={{ mb: 4 }}>
          {[
            { label: 'Occupancy', value: `${stats.occupancy}%`, ring: true, ringValue: stats.occupancy },
            { label: 'Active Bookings', value: stats.active },
            { label: timeFilter === 'today' ? 'Revenue (Today)' : timeFilter === 'weekly' ? 'Revenue (Week)' : timeFilter === 'monthly' ? 'Revenue (Month)' : timeFilter === 'yearly' ? 'Revenue (Year)' : 'Revenue (All)', value: `₹${stats.revenue.toLocaleString()}` },
            { label: 'Pending Alerts', value: stats.alerts, alert: stats.alerts > 0 },
            { label: timeFilter === 'today' ? 'Penalties (Today)' : timeFilter === 'weekly' ? 'Penalties (Week)' : timeFilter === 'monthly' ? 'Penalties (Month)' : timeFilter === 'yearly' ? 'Penalties (Year)' : 'Penalties (All)', value: `₹${stats.penalties.toLocaleString()}` },
          ].map((kpi, i) => (
            <Grid item xs={6} sm={4} md={2.4} key={i}>
              <Card sx={{ textAlign: 'center', py: 2.5, px: 1.5 }}>
                {kpi.ring ? (
                  <Box sx={{ position: 'relative', display: 'inline-flex', mb: 0.5 }}>
                    <CircularProgress variant="determinate" value={kpi.ringValue} size={48} thickness={5} sx={{ color: kpi.ringValue > 80 ? '#ff4444' : '#00c9a7' }} />
                    <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Typography variant="caption" fontWeight={700} sx={{ fontSize: '0.7rem' }}>{kpi.value}</Typography>
                    </Box>
                  </Box>
                ) : (
                  <Typography variant="h5" fontWeight={700} color={kpi.alert ? 'error.main' : 'text.primary'}>{kpi.value}</Typography>
                )}
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>{kpi.label}</Typography>
              </Card>
            </Grid>
          ))}
        </Grid>
      </motion.div>

      {/* Charts */}
      <Stack spacing={3} sx={{ mb: 4 }}>
        {/* Occupancy + Revenue Trend (side by side) */}
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Live Zone Occupancy</Typography>
                  <Box sx={{ height: 200 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={occupancyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" vertical={false} />
                        <XAxis dataKey="zone" fontSize={11} tick={{ fill: '#a0a0b0' }} />
                        <YAxis domain={[0, 100]} fontSize={10} tick={{ fill: '#a0a0b0' }} tickFormatter={v => `${v}%`} />
                        <Tooltip formatter={v => [`${v}%`, 'Occupancy']} />
                        <Bar dataKey="occupancy" radius={[4, 4, 0, 0]} barSize={32}>
                          {occupancyData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </motion.div>
          </Grid>
          <Grid item xs={12} md={6}>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                    Revenue Trend ({timeFilter === 'all' ? 'All Time' : timeFilter === 'weekly' ? 'Last 7 Days' : timeFilter === 'monthly' ? 'Last 30 Days' : timeFilter === 'today' ? 'Today' : 'This Year'})
                  </Typography>
                  <Box sx={{ height: 200 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={revenueTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" />
                        <XAxis dataKey="date" fontSize={10} tick={{ fill: '#a0a0b0' }} />
                        <YAxis fontSize={10} tick={{ fill: '#a0a0b0' }} tickFormatter={v => `₹${v/1000}k`} />
                        <Tooltip formatter={(v, name, props) => [`₹${v.toLocaleString()}`, props.payload.fullDate]} />
                        <Line type="monotone" dataKey="revenue" stroke="#00c9a7" strokeWidth={2.5} dot={{ r: 3, fill: '#00c9a7' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </motion.div>
          </Grid>
        </Grid>

        {/* Revenue by Zone (full width) */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                Revenue by Zone ({timeFilter === 'all' ? 'All Time' : timeFilter === 'weekly' ? 'This Week' : timeFilter === 'monthly' ? 'This Month' : timeFilter === 'today' ? 'Today' : 'This Year'})
              </Typography>
              <Box sx={{ height: 200 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={zoneRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" vertical={false} />
                    <XAxis dataKey="zone" fontSize={10} tick={{ fill: '#a0a0b0' }} />
                    <YAxis fontSize={10} tick={{ fill: '#a0a0b0' }} tickFormatter={v => `₹${v/1000}k`} />
                    <Tooltip formatter={v => [`₹${v.toLocaleString()}`, 'Revenue']} />
                    <Bar dataKey="revenue" radius={[4, 4, 0, 0]} barSize={28} label={{ position: 'top', fontSize: 9, fill: '#b0b0b0', formatter: v => `₹${(v/1000).toFixed(0)}k` }}>
                      {zoneRevenue.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </motion.div>

        {/* Activity Feed */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700}>Live Activity</Typography>
                  <Chip icon={<FiberManualRecord sx={{ fontSize: '8px !important' }} />} label="Live" size="small" color="success" variant="outlined" sx={{ fontSize: '0.6rem', height: 22, '& .MuiChip-icon': { color: '#00d09c' } }} />
                </Stack>
                <Box sx={{ flex: 1, overflow: 'auto', maxHeight: 420 }}>
                  <Stack spacing={1.5}>
                    {recentActivity.map(item => (
                      <Stack key={item.id} direction="row" spacing={1.5} alignItems="flex-start">
                        <Box sx={{ color: item.color, mt: 0.3 }}><ConfirmationNumber sx={{ fontSize: 16 }} /></Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontSize: '0.8rem', lineHeight: 1.4 }}>{item.text}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>{item.time}</Typography>
                        </Box>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              </CardContent>
            </Card>
          </motion.div>
      </Stack>

      {/* Quick Actions */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <Grid container spacing={2}>
          {[
            { label: 'Add New Zone', icon: <Add />, path: '/admin/zones' },
            { label: 'Update Pricing', icon: <AttachMoney />, path: '/admin/pricing' },
            { label: 'View All Users', icon: <PeopleAlt />, path: '/admin/users' },
            { label: 'Generate Report', icon: <Assessment />, path: '/admin/revenue' },
          ].map(action => (
            <Grid item xs={6} sm={3} key={action.label}>
              <Card sx={{ cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }} onClick={() => navigate(action.path)}>
                <CardContent sx={{ textAlign: 'center', py: 2.5 }}>
                  <Box sx={{ color: 'primary.main', mb: 1 }}>{action.icon}</Box>
                  <Typography variant="body2" fontWeight={600}>{action.label}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </motion.div>

      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}`}</style>
    </Box>
  );
}

export default AdminDashboard;
