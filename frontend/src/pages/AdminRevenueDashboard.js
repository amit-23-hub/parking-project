import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import api from '../services/api';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  Stack,
  ToggleButtonGroup,
  ToggleButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Chip,
} from '@mui/material';
import {
  TrendingUp,
  Download,
  LocalParking,
} from '@mui/icons-material';
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  Area, AreaChart,
} from 'recharts';

const ZONE_COLORS = ['#ff6b35', '#00c9a7', '#ffc107', '#8b5cf6', '#4ecdc4', '#e91e63', '#3f51b5'];
const IST = 'Asia/Kolkata';
const PERIOD_KEYS = ['today', 'week', 'month', 'all'];

function parseBookingDate(raw) {
  if (!raw) return null;
  const s = String(raw);
  const normalized =
    s.includes('T') && !s.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(s) ? `${s}Z` : s;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

function istDateKey(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(date);
}

function getPeriodStart(period) {
  const now = new Date();
  const todayKey = istDateKey(now);

  if (period === 'today') {
    return new Date(`${todayKey}T00:00:00+05:30`);
  }
  if (period === 'week') {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    return new Date(`${istDateKey(d)}T00:00:00+05:30`);
  }
  if (period === 'month') {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    return new Date(`${istDateKey(d)}T00:00:00+05:30`);
  }
  return new Date(0);
}

function bookingRevenue(b) {
  return (
    Number(b.amount || b.cost || 0) +
    Number(b.overstayPenalty || 0) +
    Number(b.noshowCharge || 0)
  );
}

function filterBookingsByPeriod(bookings, period) {
  const start = getPeriodStart(period);
  return bookings.filter((b) => {
    const created = parseBookingDate(b.createdAt || b.startTime);
    return created && created >= start;
  });
}

function computeKpisFromBookings(bookings) {
  return PERIOD_KEYS.reduce((acc, key) => {
    acc[key] = filterBookingsByPeriod(bookings, key).reduce(
      (sum, b) => sum + bookingRevenue(b),
      0
    );
    return acc;
  }, { today: 0, week: 0, month: 0, all: 0 });
}

function AdminRevenueDashboard() {
  const [period, setPeriod] = useState('month');
  const [loading, setLoading] = useState(true);
  const [allBookings, setAllBookings] = useState([]);
  const [zones, setZones] = useState([]);
  const [kpis, setKpis] = useState({ today: 0, week: 0, month: 0, all: 0 });

  useEffect(() => { loadAllData(); }, []);

  const loadAllData = async () => {
    try {
      const [bookingsRes, zonesRes] = await Promise.all([
        api.get('/bookings', { params: { user_id: 'all' } }),
        api.get('/zones'),
      ]);

      const bookings = bookingsRes.data.bookings || [];
      setAllBookings(bookings);
      setZones(zonesRes.data.zones || []);
      setKpis(computeKpisFromBookings(bookings));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Filter bookings based on selected period
  const filteredBookings = useMemo(
    () => filterBookingsByPeriod(allBookings, period),
    [period, allBookings]
  );

  // Build revenue trend data based on period (IST dates, aligned with filters)
  const trendData = useMemo(() => {
    let days;
    if (period === 'today') days = 1;
    else if (period === 'week') days = 7;
    else if (period === 'month') days = 30;
    else days = 60;

    const data = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateKey = istDateKey(d);
      const dayBookings = allBookings.filter((b) => {
        const created = parseBookingDate(b.createdAt || b.startTime);
        return created && istDateKey(created) === dateKey;
      });
      const dayRevenue = dayBookings.reduce((sum, b) => sum + bookingRevenue(b), 0);
      data.push({
        date: dateKey,
        label: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: IST }),
        revenue: Math.round(dayRevenue),
      });
    }
    return data;
  }, [period, allBookings]);

  // Zone revenue (filtered)
  const zoneRevenue = useMemo(() => {
    const zoneNameMap = {};
    zones.forEach(z => {
      zoneNameMap[z.zoneId] = z.zoneName || z.zone_name || z.name || z.zoneId;
    });

    const zoneMap = {};
    // Ensure all zones appear
    Object.values(zoneNameMap).forEach(name => { zoneMap[name] = 0; });

    filteredBookings.forEach(b => {
      const zoneName = zoneNameMap[b.zoneId] || b.zoneName || b.zone_name || b.zoneId || 'Unknown';
      const amount = Number(b.amount || b.cost || 0) + Number(b.overstayPenalty || 0);
      zoneMap[zoneName] = (zoneMap[zoneName] || 0) + amount;
    });

    return Object.entries(zoneMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([zone, revenue], i) => ({
        zone,
        revenue: Math.round(revenue),
        color: ZONE_COLORS[i % ZONE_COLORS.length],
      }));
  }, [filteredBookings, zones]);

  // Booking stats (filtered)
  const bookingStats = useMemo(() => {
    let regular = 0, penalties = 0, cancellation = 0;
    filteredBookings.forEach(b => {
      regular += Number(b.amount || b.cost || 0);
      penalties += Number(b.overstayPenalty || 0) + Number(b.noshowPenalty || 0);
      if (b.status === 'cancelled') {
        cancellation += Number(b.cancellationFee || 0);
      }
    });
    return { regular: Math.round(regular), penalties: Math.round(penalties), cancellation: Math.round(cancellation) };
  }, [filteredBookings]);

  // Occupancy data for pie chart (real-time from zones)
  const occupancyPieData = useMemo(() => {
    if (zones.length === 0) return [];
    return zones.map((z, i) => {
      const total = z.totalSlots || z.total_slots || 20;
      const available = z.availableSlots || z.available_slots || z.available || 0;
      const occupied = total - available;
      return {
        zone: z.zoneName || z.zone_name || z.name || `Zone ${z.zoneId}`,
        occupied,
        available,
        total,
        color: ZONE_COLORS[i % ZONE_COLORS.length],
      };
    }).sort((a, b) => a.zone.localeCompare(b.zone));
  }, [zones]);

  // Overall occupancy for the pie
  const totalSlots = occupancyPieData.reduce((s, z) => s + z.total, 0);
  const totalOccupied = occupancyPieData.reduce((s, z) => s + z.occupied, 0);
  const totalAvailable = totalSlots - totalOccupied;
  const occupancyPercent = totalSlots > 0 ? Math.round((totalOccupied / totalSlots) * 100) : 0;

  const occupancyDonut = [
    { name: 'Occupied', value: totalOccupied, color: '#ff6b35' },
    { name: 'Available', value: totalAvailable, color: '#00c9a7' },
  ];

  // Revenue breakdown donut
  const totalRevenue = bookingStats.regular + bookingStats.penalties + bookingStats.cancellation;
  const revenueBreakdown = [
    { name: 'Bookings', value: bookingStats.regular, color: '#ff6b35' },
    { name: 'Penalties', value: bookingStats.penalties, color: '#ffc107' },
    { name: 'Cancellations', value: bookingStats.cancellation, color: '#8b5cf6' },
  ].filter(i => i.value > 0);

  const formatCurrency = (val) => {
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
    return `₹${val}`;
  };

  const periodLabel = period === 'today' ? 'Today' : period === 'week' ? 'This Week' : period === 'month' ? 'This Month' : 'All Time';

  const kpiCards = [
    { key: 'today', label: 'Today', value: formatCurrency(kpis.today), border: '#00c9a7' },
    { key: 'week', label: 'This Week', value: formatCurrency(kpis.week), border: '#4ecdc4' },
    { key: 'month', label: 'This Month', value: formatCurrency(kpis.month), border: '#ff6b35' },
    { key: 'all', label: 'All Time', value: formatCurrency(kpis.all), border: '#8b5cf6' },
  ];

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} sx={{ mb: 3 }} spacing={2}>
          <Box>
            <Typography variant="h5" fontWeight={700}>Revenue & Analytics</Typography>
            <Typography variant="body2" color="text.secondary">Financial performance from real booking data</Typography>
          </Box>
          <Button variant="outlined" size="small" startIcon={<Download />} sx={{ borderRadius: 2, textTransform: 'none' }}>Export Report</Button>
        </Stack>

        {/* Time Filter */}
        <ToggleButtonGroup value={period} exclusive onChange={(_, v) => v && setPeriod(v)} size="small" sx={{ mb: 3 }}>
          <ToggleButton value="today" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>Today</ToggleButton>
          <ToggleButton value="week" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>This Week</ToggleButton>
          <ToggleButton value="month" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>This Month</ToggleButton>
          <ToggleButton value="all" sx={{ px: 2, textTransform: 'none', fontWeight: 600 }}>All Time</ToggleButton>
        </ToggleButtonGroup>
      </motion.div>

      {/* KPI Cards */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
        <Grid container spacing={2} sx={{ mb: 4 }}>
          {kpiCards.map((kpi) => (
            <Grid item xs={6} sm={3} key={kpi.key}>
              <Card
                onClick={() => setPeriod(kpi.key)}
                sx={{
                  borderTop: `3px solid ${kpi.border}`,
                  cursor: 'pointer',
                  outline: period === kpi.key ? '2px solid' : 'none',
                  outlineColor: period === kpi.key ? 'primary.main' : 'transparent',
                  bgcolor: period === kpi.key ? 'action.selected' : 'background.paper',
                }}
              >
                <CardContent sx={{ py: 2, px: 2 }}>
                  <Typography variant="caption" color="text.secondary">{kpi.label}</Typography>
                  <Typography variant="h6" fontWeight={700} sx={{ my: 0.3 }}>{kpi.value}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </motion.div>

      {/* Charts Row 1: Revenue Trend + Occupancy Pie */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {/* Revenue Trend */}
        <Grid item xs={12} md={7}>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card sx={{ height: '100%' }}><CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="subtitle2" fontWeight={700}>Revenue Trend — {periodLabel}</Typography>
                <Chip label={`${filteredBookings.length} bookings`} size="small" sx={{ fontSize: '0.6rem', height: 20 }} />
              </Stack>
              <Box sx={{ height: 220, width: '100%' }}>
                {trendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%" key={`trend-${period}`}>
                    <AreaChart data={trendData}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ff6b35" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#ff6b35" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" />
                      <XAxis dataKey="label" fontSize={9} tick={{ fill: '#b0b0b0' }} interval={Math.max(0, Math.floor(trendData.length / 7) - 1)} />
                      <YAxis fontSize={9} tick={{ fill: '#b0b0b0' }} tickFormatter={v => `₹${v}`} />
                      <Tooltip formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Revenue']} labelFormatter={(label) => label} />
                      <Area type="monotone" dataKey="revenue" stroke="#ff6b35" strokeWidth={2} fill="url(#revGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                    <Typography variant="body2" color="text.secondary">No revenue data for this period</Typography>
                  </Box>
                )}
              </Box>
            </CardContent></Card>
          </motion.div>
        </Grid>

        {/* Occupancy Pie Chart (Real-time) */}
        <Grid item xs={12} md={5}>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <Card sx={{ height: '100%' }}><CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <LocalParking sx={{ fontSize: 18, color: 'primary.main' }} />
                <Typography variant="subtitle2" fontWeight={700}>Live Occupancy</Typography>
              </Stack>
              <Box sx={{ height: 220, width: '100%', position: 'relative' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={occupancyDonut} cx="50%" cy="50%" innerRadius={60} outerRadius={85} paddingAngle={3} dataKey="value">
                      {occupancyDonut.map(e => <Cell key={e.name} fill={e.color} />)}
                    </Pie>
                    <Tooltip formatter={(v, name) => [`${v} slots`, name]} />
                    <Legend wrapperStyle={{ fontSize: '0.7rem' }} />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center label */}
                <Box sx={{ position: 'absolute', top: '42%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
                  <Typography variant="h5" fontWeight={700} color={occupancyPercent > 80 ? 'error.main' : 'text.primary'}>{occupancyPercent}%</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6rem' }}>Occupied</Typography>
                </Box>
              </Box>
              {/* Zone breakdown */}
              <Stack spacing={0.5} sx={{ mt: 1 }}>
                {occupancyPieData.map((z, i) => (
                  <Stack key={z.zone} direction="row" justifyContent="space-between" alignItems="center">
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: z.color }} />
                      <Typography variant="caption">{z.zone}</Typography>
                    </Stack>
                    <Typography variant="caption" fontWeight={600}>{z.occupied}/{z.total}</Typography>
                  </Stack>
                ))}
              </Stack>
            </CardContent></Card>
          </motion.div>
        </Grid>
      </Grid>

      {/* Charts Row 2: Revenue by Zone + Revenue Breakdown */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {/* Revenue by Zone */}
        <Grid item xs={12} md={7}>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <Card sx={{ height: '100%' }}><CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Revenue by Zone — {periodLabel}</Typography>
              <Box sx={{ height: 220, width: '100%' }}>
                {zoneRevenue.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%" key={`zone-${period}`}>
                    <BarChart data={zoneRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" vertical={false} />
                      <XAxis dataKey="zone" fontSize={10} tick={{ fill: '#b0b0b0' }} />
                      <YAxis fontSize={9} tick={{ fill: '#b0b0b0' }} tickFormatter={v => `₹${v}`} />
                      <Tooltip formatter={v => [`₹${v.toLocaleString()}`, 'Revenue']} />
                      <Bar dataKey="revenue" radius={[4, 4, 0, 0]} barSize={32}>
                        {zoneRevenue.map((e, i) => <Cell key={i} fill={e.color} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                    <Typography variant="body2" color="text.secondary">No zone revenue data</Typography>
                  </Box>
                )}
              </Box>
            </CardContent></Card>
          </motion.div>
        </Grid>

        {/* Revenue Breakdown Donut */}
        <Grid item xs={12} md={5}>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
            <Card sx={{ height: '100%' }}><CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Revenue Sources — {periodLabel}</Typography>
              <Box sx={{ height: 180, width: '100%' }}>
                {revenueBreakdown.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%" key={`breakdown-${period}`}>
                    <PieChart>
                      <Pie data={revenueBreakdown} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                        {revenueBreakdown.map(e => <Cell key={e.name} fill={e.color} />)}
                      </Pie>
                      <Tooltip formatter={v => [`₹${v.toLocaleString()}`, 'Amount']} />
                      <Legend wrapperStyle={{ fontSize: '0.65rem' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                    <Typography variant="body2" color="text.secondary">No revenue data for this period</Typography>
                  </Box>
                )}
              </Box>
              {/* Summary */}
              <Stack spacing={1} sx={{ mt: 1 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="caption" color="text.secondary">Bookings</Typography>
                  <Typography variant="caption" fontWeight={700}>₹{bookingStats.regular.toLocaleString()}</Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="caption" color="text.secondary">Penalties</Typography>
                  <Typography variant="caption" fontWeight={700} color="warning.main">₹{bookingStats.penalties.toLocaleString()}</Typography>
                </Stack>
                {bookingStats.cancellation > 0 && (
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">Cancellation Fees</Typography>
                    <Typography variant="caption" fontWeight={700} color="error.main">₹{bookingStats.cancellation.toLocaleString()}</Typography>
                  </Stack>
                )}
                <Stack direction="row" justifyContent="space-between" sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" fontWeight={700}>Total ({periodLabel})</Typography>
                  <Typography variant="body2" fontWeight={700} color="primary.main">₹{totalRevenue.toLocaleString()}</Typography>
                </Stack>
              </Stack>
            </CardContent></Card>
          </motion.div>
        </Grid>
      </Grid>

      {/* Zone Revenue Table */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={700}>Zone-wise Revenue — {periodLabel}</Typography>
              <Typography variant="caption" color="text.secondary">Total: ₹{totalRevenue.toLocaleString()}</Typography>
            </Stack>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                    <TableCell>Zone</TableCell>
                    <TableCell align="center">Bookings</TableCell>
                    <TableCell align="right">Revenue</TableCell>
                    <TableCell align="right">% of Total</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {zoneRevenue.map((row, i) => {
                    const zoneBookingCount = filteredBookings.filter(b => {
                      const zoneName = b.zoneName || b.zone_name || b.zoneId;
                      return zoneName === row.zone || b.zoneId === row.zone;
                    }).length;
                    return (
                      <TableRow key={row.zone} sx={{ bgcolor: i % 2 === 0 ? 'transparent' : 'action.hover' }}>
                        <TableCell>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: row.color }} />
                            <Typography variant="body2" fontWeight={600}>{row.zone}</Typography>
                          </Stack>
                        </TableCell>
                        <TableCell align="center"><Typography variant="body2">{zoneBookingCount}</Typography></TableCell>
                        <TableCell align="right"><Typography variant="body2" fontWeight={600}>₹{row.revenue.toLocaleString()}</Typography></TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" fontWeight={600}>
                            {totalRevenue > 0 ? Math.round((row.revenue / totalRevenue) * 100) : 0}%
                          </Typography>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      </motion.div>
    </Box>
  );
}

export default AdminRevenueDashboard;
