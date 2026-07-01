import { Box, Card, CardContent, Grid, Skeleton, Stack } from '@mui/material';

/**
 * Dashboard loading skeleton — matches the stats + zone cards layout.
 */
export function DashboardSkeleton() {
  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      {/* Welcome banner skeleton */}
      <Skeleton variant="rounded" height={120} sx={{ borderRadius: 4, mb: 4 }} />

      {/* Stats row */}
      <Grid container spacing={3} sx={{ mb: 5 }}>
        {[1, 2, 3, 4].map((i) => (
          <Grid item xs={12} sm={6} md={3} key={i}>
            <Card>
              <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                <Skeleton variant="rounded" width={48} height={48} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton width="60%" height={28} />
                  <Skeleton width="40%" height={16} />
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Zone cards */}
      <Skeleton width={200} height={32} sx={{ mb: 3 }} />
      <Grid container spacing={3}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Grid item xs={12} sm={6} md={4} key={i}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Skeleton width="70%" height={24} sx={{ mb: 1 }} />
                <Skeleton width="50%" height={16} sx={{ mb: 2 }} />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                  <Skeleton variant="circular" width={72} height={72} />
                  <Box>
                    <Skeleton width={60} height={28} />
                    <Skeleton width={80} height={14} />
                  </Box>
                </Box>
                <Skeleton variant="rounded" height={40} sx={{ borderRadius: 2 }} />
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}

/**
 * Booking history loading skeleton — matches the card list layout.
 */
export function BookingHistorySkeleton() {
  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      <Skeleton width={200} height={36} sx={{ mb: 1 }} />
      <Skeleton width={280} height={20} sx={{ mb: 4 }} />
      <Stack spacing={2}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Card key={i}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                <Box>
                  <Skeleton width={120} height={24} />
                  <Skeleton width={80} height={16} />
                </Box>
                <Skeleton variant="rounded" width={80} height={28} sx={{ borderRadius: 2 }} />
              </Box>
              <Stack direction="row" spacing={3}>
                <Skeleton width={80} height={16} />
                <Skeleton width={100} height={16} />
                <Skeleton width={60} height={16} />
                <Skeleton width={60} height={16} />
              </Stack>
            </CardContent>
          </Card>
        ))}
      </Stack>
    </Box>
  );
}

/**
 * Admin table loading skeleton — matches table/grid layout.
 */
export function AdminTableSkeleton() {
  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      <Skeleton width={240} height={36} sx={{ mb: 1 }} />
      <Skeleton width={320} height={20} sx={{ mb: 4 }} />

      {/* Stats chips */}
      <Stack direction="row" spacing={2} sx={{ mb: 4 }}>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} variant="rounded" width={140} height={36} sx={{ borderRadius: 2 }} />
        ))}
      </Stack>

      {/* Table rows */}
      <Card>
        <CardContent>
          <Stack spacing={2}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Box key={i} sx={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                <Skeleton width="15%" height={20} />
                <Skeleton width="20%" height={20} />
                <Skeleton width="10%" height={20} />
                <Skeleton width="15%" height={20} />
                <Skeleton width="10%" height={20} />
                <Skeleton variant="rounded" width={70} height={24} sx={{ borderRadius: 2 }} />
              </Box>
            ))}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}

/**
 * Heatmap/grid loading skeleton.
 */
export function HeatmapSkeleton() {
  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      <Skeleton width={240} height={36} sx={{ mb: 1 }} />
      <Skeleton width={280} height={20} sx={{ mb: 4 }} />
      <Stack direction="row" spacing={2} sx={{ mb: 4 }}>
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} variant="rounded" width={140} height={36} sx={{ borderRadius: 2 }} />
        ))}
      </Stack>
      <Grid container spacing={3}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Grid item xs={12} sm={6} md={4} key={i}>
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Skeleton width="60%" height={24} sx={{ mb: 1 }} />
                <Skeleton width="40%" height={16} sx={{ mb: 2 }} />
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 2 }}>
                  <Skeleton variant="circular" width={80} height={80} />
                  <Box>
                    <Skeleton width={50} height={28} />
                    <Skeleton width={80} height={14} />
                  </Box>
                </Box>
                <Skeleton variant="rounded" height={40} sx={{ borderRadius: 1 }} />
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
