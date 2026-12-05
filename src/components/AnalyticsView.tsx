import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PipelineAnalytics } from '../lib/analytics/queries';

interface AnalyticsViewProps {
  analytics: PipelineAnalytics;
  isDark: boolean;
}

const CHANNEL_BAR_FILLS = ['#1B4332', '#C2410C', '#B45309', '#57534E', '#78716C', '#A8A29E'];
const CHANNEL_BAR_FILLS_DARK = ['#2D6A4F', '#EA580C', '#D97706', '#78716C', '#57534E', '#44403C'];

export function AnalyticsView({ analytics, isDark }: AnalyticsViewProps) {
  const funnelData = analytics.funnel.map((f) => ({
    name: f.label.replace(' (Rejected / Ghosted / Withdrawn)', ''),
    count: f.count,
    fill: f.chartFill,
  }));

  const channelFills = isDark ? CHANNEL_BAR_FILLS_DARK : CHANNEL_BAR_FILLS;
  const channelData = analytics.channelEfficiency.map((c, idx) => ({
    name: c.channel,
    conversionRate: c.conversionRate,
    total: c.totalCount,
    interviews: c.screenCount,
    fill: channelFills[idx % channelFills.length],
  }));

  const gridStroke = isDark ? '#36312B' : '#E2DDD3';
  const tickFill = isDark ? '#A8A29E' : '#57534E';
  const labelFill = isDark ? '#F5F2EC' : '#1C1917';
  const tooltipBg = isDark ? '#1D1A17' : '#FFFFFF';
  const tooltipBorder = isDark ? '#36312B' : '#E2DDD3';

  return (
    <div className="flex flex-col gap-7 animate-ed-enter">
      {/* Editorial Top Summary */}
      <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 flex flex-wrap items-center justify-between gap-6">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-ed-terracotta font-semibold">
            KPI Diagnostic Telemetry
          </span>
          <h1 className="font-serif text-[28px] leading-tight font-bold text-ed-ink dark:text-ed-dark-ink mt-1">
            Conversion &amp; Channel Analytics
          </h1>
          <p className="text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-1">
            {analytics.oaDiagnosticAlert}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 sm:gap-8">
          <div>
            <div className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
              OA Yield
            </div>
            <div className="font-serif text-[26px] font-bold text-ed-forest dark:text-ed-dark-on-mint tabular-nums">
              {analytics.oaYieldPercentage.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Tech Pass
            </div>
            <div className="font-serif text-[26px] font-bold text-ed-terracotta dark:text-ed-dark-on-terracotta tabular-nums">
              {analytics.technicalPassRate.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase text-ed-ink-muted dark:text-ed-dark-ink-muted">
              Velocity
            </div>
            <div className="font-serif text-[26px] font-bold text-ed-ink dark:text-ed-dark-ink tabular-nums">
              {analytics.pipelineVelocityDays.toFixed(1)}d
            </div>
          </div>
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
              Lifecycle Stage Distribution
            </h2>
            <p className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
              Volume across Wishlist, Applied, OA, Interviews, Offers, and Closed records
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={funnelData}
                layout="vertical"
                margin={{ top: 6, right: 32, left: 10, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: tickFill, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={154}
                  tick={{ fill: tickFill, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(27,67,50,0.04)' }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 6, 6, 0]}
                  barSize={22}
                  isAnimationActive={false}
                >
                  {funnelData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="right"
                    style={{
                      fill: labelFill,
                      fontSize: 11,
                      fontWeight: 600,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
              Acquisition Channel ROI
            </h2>
            <p className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
              Percentage of submissions reaching Recruiter Screen, Technical Interview, or Offer
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={channelData}
                margin={{ top: 20, right: 16, left: 0, bottom: 28 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: tickFill, fontSize: 11 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fill: tickFill, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(27,67,50,0.04)' }}
                  formatter={(value: unknown) => [`${value}%`, 'Interview Conversion']}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="conversionRate"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                  isAnimationActive={false}
                >
                  {channelData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                  <LabelList
                    dataKey="conversionRate"
                    position="top"
                    formatter={(v: unknown) => `${v}%`}
                    style={{
                      fill: labelFill,
                      fontSize: 11,
                      fontWeight: 600,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Skill Cluster Traction */}
      <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
            Technical Skill Cluster Traction
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
            Roles &middot; Interview Yield
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {analytics.skillClusterBreakdown.map((item) => {
            const rate =
              item.count > 0 ? Math.round((item.interviewCount / item.count) * 100) : 0;
            return (
              <div
                key={item.cluster}
                className="rounded-xl bg-ed-linen/70 dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border p-4 flex flex-col gap-3"
              >
                <div className="text-[13px] font-semibold text-ed-ink dark:text-ed-dark-ink">
                  {item.cluster}
                </div>
                <div className="flex items-baseline justify-between font-mono tabular-nums">
                  <span className="font-serif text-[26px] leading-none font-bold text-ed-forest dark:text-ed-dark-on-mint">
                    {item.count}
                  </span>
                  <span className="text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                    {item.interviewCount} {item.interviewCount === 1 ? 'interview' : 'interviews'} ({rate}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-ed-linen-deep dark:bg-ed-dark-linen-deep overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      rate >= 50
                        ? 'bg-ed-forest dark:bg-ed-dark-forest'
                        : rate > 0
                          ? 'bg-ed-terracotta'
                          : 'bg-ed-border dark:bg-ed-dark-border'
                    }`}
                    style={{ width: `${Math.max(rate, rate > 0 ? 12 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* KPI Diagnostic Reference Table */}
      <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-ed-border dark:border-ed-dark-border">
          <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
            KPI Diagnostic Reference Table
          </h2>
          <p className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted mt-0.5">
            Live portfolio benchmarks evaluated against engineering internship standards.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-ed-border dark:border-ed-dark-border bg-ed-linen/60 dark:bg-ed-dark-linen/60 font-mono text-[11px] uppercase tracking-wider text-ed-ink-muted dark:text-ed-dark-ink-muted">
                <th className="py-3 px-5">Metric</th>
                <th className="py-3 px-4">Formula</th>
                <th className="py-3 px-4">Live Value</th>
                <th className="py-3 px-4">Target Benchmark</th>
                <th className="py-3 px-5">Diagnostic Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ed-border/70 dark:divide-ed-dark-border text-sm">
              {analytics.benchmarks.map((b) => (
                <tr key={b.id}>
                  <td className="py-3.5 px-5 font-bold text-ed-ink dark:text-ed-dark-ink whitespace-nowrap">
                    {b.metricName}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted whitespace-nowrap">
                    {b.formula}
                  </td>
                  <td className="py-3.5 px-4 font-serif text-base font-bold text-ed-ink dark:text-ed-dark-ink tabular-nums whitespace-nowrap">
                    {b.currentValue}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted whitespace-nowrap">
                    {b.targetBenchmark}
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`shrink-0 mt-0.5 px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold uppercase ${
                          b.status === 'healthy'
                            ? 'bg-ed-mint-soft text-ed-on-mint dark:bg-ed-dark-mint-soft dark:text-ed-dark-on-mint'
                            : b.status === 'warning'
                              ? 'bg-ed-ochre-soft text-ed-on-ochre dark:bg-ed-dark-ochre-soft dark:text-ed-dark-on-ochre'
                              : 'bg-ed-linen text-ed-ink-muted dark:bg-ed-dark-linen dark:text-ed-dark-ink-muted'
                        }`}
                      >
                        {b.status}
                      </span>
                      <span className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
                        {b.diagnosticMessage}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
