// The dashboard (DASH-1 to DASH-8), laid out as docs/mockups/final-dashboard.html: four figures,
// the two charts, then the funnel beside follow-ups and recent activity. The charts are
// Recharts; the funnel is drawn by hand.

import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useDashboard } from '../api/hooks'
import type { DashboardData, FollowUp, RecentEntry } from '../api/types'
import { DoneCheckbox } from '../components/DoneCheckbox'
import { BigMoney } from '../components/Money'
import { QueryState } from '../components/States'
import {
  axisMoney,
  axisTicks,
  countChange,
  funnelBands,
  funnelSentence,
  moneyChange,
  monthRange,
  revenueSentence,
  type Change,
} from '../lib/dashboard'
import { formatDate, formatDayShort, monthLabel, monthName } from '../lib/dates'
import { formatMoney, formatMoneyShort } from '../lib/money'
import { STAGE_COLOR, type Stage } from '../lib/stages'

const GREEN = 'var(--green)'
const RASPBERRY = 'var(--raspberry)'
const GRID = 'var(--line)'
const AXIS = { fontFamily: 'var(--mono)', fontSize: 11, fill: 'var(--ink-soft)' }

export function Dashboard() {
  const query = useDashboard()
  const data = query.data

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        {data && <span className="date">{formatDate(data.today)}</span>}
      </div>
      {!data ? (
        <QueryState query={query} />
      ) : (
        <>
          <Figures data={data} />
          <section className="grid charts">
            <RevenueChart data={data} />
            <WonLostChart data={data} />
          </section>
          <section className="grid bottom">
            <Funnel data={data} />
            <FollowUps followUps={data.follow_ups} today={data.today} />
            <Recent entries={data.recent} today={data.today} />
          </section>
        </>
      )}
    </>
  )
}

// ---- The four figures (DASH-1) --------------------------------------------------------------

function ChangeNote({ change }: { change: Change }) {
  return (
    <div className="kpi-note">
      <span className={change.direction}>{change.text}</span> {change.rest}
    </div>
  )
}

function Figures({ data }: { data: DashboardData }) {
  const { figures, months } = data
  const lastMonth = monthName(months[months.length - 2].month)
  return (
    <section className="grid kpis" aria-label="This month and the open pipeline">
      <div className="panel" data-testid="revenue-won">
        <div className="kpi-label">Revenue won this month</div>
        <div className="kpi-value">
          <BigMoney value={figures.revenue_won} />
        </div>
        <ChangeNote change={moneyChange(figures.revenue_won, figures.revenue_won_last_month, lastMonth)} />
      </div>
      <div className="panel" data-testid="deals-won">
        <div className="kpi-label">Deals won this month</div>
        <div className="kpi-value">{figures.deals_won}</div>
        <ChangeNote change={countChange(figures.deals_won, figures.deals_won_last_month, lastMonth)} />
      </div>
      <Link className="panel kpi-panel-link" to="/pipeline" data-testid="open-pipeline">
        <div className="kpi-label">Open pipeline</div>
        <div className="kpi-value">
          <BigMoney value={figures.open_value} />
        </div>
        <div className="kpi-note">
          <span className="kpi-link">
            {figures.open_count} open {figures.open_count === 1 ? 'deal' : 'deals'}
          </span>
        </div>
      </Link>
      <div className="panel" data-testid="expected-revenue">
        <div className="kpi-label">Expected revenue</div>
        <div className="kpi-value">
          <BigMoney value={figures.expected_revenue} />
        </div>
        <div className="kpi-note">Value times probability of close</div>
      </div>
    </section>
  )
}

// ---- Charts (DASH-2, DASH-3, DASH-8) --------------------------------------------------------

type MonthRow = {
  month: string
  label: string
  name: string
  revenue_won: number
  deals_won: number
  deals_lost: number
}

function monthRows(data: DashboardData): MonthRow[] {
  return data.months.map((month) => ({ ...month, label: monthLabel(month.month), name: monthName(month.month) }))
}

/** The tooltip both charts share: the month, then each figure in full. */
function ChartTip({
  active,
  payload,
  lines,
}: {
  active?: boolean
  payload?: { payload: MonthRow }[]
  lines: (row: MonthRow) => string[]
}) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="chart-tip">
      <div className="chart-tip-title">
        {row.name} {row.month.slice(0, 4)}
      </div>
      {lines(row).map((line) => (
        <div key={line} className="num">
          {line}
        </div>
      ))}
    </div>
  )
}

function RevenueChart({ data }: { data: DashboardData }) {
  const rows = monthRows(data)
  const best = rows.reduce((top, row) => (row.revenue_won > top.revenue_won ? row : top), rows[0])
  const ticks = axisTicks(best.revenue_won)
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Revenue won</h2>
        <span className="sub">Last six months</span>
      </div>
      <div className="chart" role="img" aria-label={revenueSentence(rows)} data-testid="revenue-chart">
        <ResponsiveContainer width="100%" height={250}>
          <AreaChart data={rows} margin={{ top: 28, right: 24, bottom: 0, left: 8 }}>
            <defs>
              <linearGradient id="revenue-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={GREEN} stopOpacity={0.22} />
                <stop offset="1" stopColor={GREEN} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="label"
              tick={AXIS}
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              padding={{ left: 24, right: 24 }}
            />
            <YAxis
              tick={AXIS}
              tickLine={false}
              axisLine={false}
              tickFormatter={axisMoney}
              width={56}
              ticks={ticks}
              domain={[0, ticks[ticks.length - 1]]}
            />
            <Tooltip
              cursor={{ stroke: 'var(--border)' }}
              content={<ChartTip lines={(row) => [`${formatMoney(row.revenue_won)} won`]} />}
            />
            <Area
              type="linear"
              dataKey="revenue_won"
              name="Revenue won"
              stroke={GREEN}
              strokeWidth={3}
              fill="url(#revenue-fade)"
              dot={{ r: 4.5, fill: 'var(--chart-dot)', stroke: GREEN, strokeWidth: 3 }}
              activeDot={{ r: 6, fill: 'var(--chart-dot)', stroke: GREEN, strokeWidth: 3 }}
              isAnimationActive={false}
            >
              {/* The best month carries its figure, as in the mockup. */}
              <LabelList
                dataKey="revenue_won"
                content={({ x, y, index }) =>
                  best.revenue_won > 0 && rows[Number(index)]?.month === best.month ? (
                    <text x={Number(x)} y={Number(y) - 14} textAnchor="middle" className="chart-peak">
                      {formatMoney(best.revenue_won)}
                    </text>
                  ) : null
                }
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function WonLostChart({ data }: { data: DashboardData }) {
  const rows = monthRows(data)
  const sentence = `Bar chart of deals won and lost each month ${monthRange(rows)}. ${rows
    .map((row) => `${row.name}: ${row.deals_won} won, ${row.deals_lost} lost`)
    .join('. ')}.`
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Deals won and lost</h2>
        <div className="legend">
          <span>
            <i style={{ background: 'var(--green)' }} aria-hidden="true" />
            Won
          </span>
          <span>
            <i style={{ background: 'var(--raspberry)' }} aria-hidden="true" />
            Lost
          </span>
        </div>
      </div>
      <div className="chart" role="img" aria-label={sentence} data-testid="won-lost-chart">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={rows} margin={{ top: 28, right: 8, bottom: 0, left: 0 }} barGap={4}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} tickMargin={10} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={28} />
            <Tooltip
              cursor={{ fill: 'var(--wash)', stroke: 'var(--chart-cursor-edge)' }}
              content={<ChartTip lines={(row) => [`${row.deals_won} won`, `${row.deals_lost} lost`]} />}
            />
            <Bar dataKey="deals_won" name="Won" fill={GREEN} radius={4} barSize={20} isAnimationActive={false} />
            <Bar dataKey="deals_lost" name="Lost" fill={RASPBERRY} radius={4} barSize={20} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ---- The funnel (DASH-4) --------------------------------------------------------------------

function Funnel({ data }: { data: DashboardData }) {
  const bands = funnelBands(data.funnel)
  const empty = data.funnel.every((band) => band.value === 0)
  return (
    <div className="panel" data-testid="funnel">
      <div className="panel-head">
        <h2>Sales funnel</h2>
        <span className="sub">Value reaching each stage</span>
      </div>
      {empty ? (
        <p className="empty-line">No deals yet.</p>
      ) : (
        <>
          <svg className="funnel" viewBox="0 0 340 268" role="img" aria-label={funnelSentence(data.funnel)}>
            <g strokeWidth={3} strokeLinejoin="round">
              {bands.map((band) => (
                <polygon
                  key={band.stage}
                  points={band.points}
                  fill={STAGE_COLOR[band.stage as Stage]}
                  stroke={STAGE_COLOR[band.stage as Stage]}
                />
              ))}
            </g>
            {bands.map((band) => (
              <g key={band.stage}>
                <text className="stage-name" x={232} y={band.labelY}>
                  {band.stage}
                </text>
                <text className="stage-value" x={232} y={band.labelY + 17}>
                  <title>{formatMoney(band.value)}</title>
                  {formatMoneyShort(band.value)}
                </text>
              </g>
            ))}
          </svg>
          {data.win_share !== null && (
            <p className="sub funnel-share">{data.win_share}% of the value that enters the pipeline is won.</p>
          )}
        </>
      )}
    </div>
  )
}

// ---- Follow-ups (DASH-6) and recent activity (DASH-5) ---------------------------------------

/** The contact or deal an entry belongs to, as a link. */
function BelongsTo({
  entry,
}: {
  entry: { contact_id: number | null; contact_name: string | null; deal_id: number | null; deal_name: string | null }
}) {
  if (entry.deal_id !== null && entry.deal_name) return <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>
  if (entry.contact_id !== null && entry.contact_name)
    return <Link to={`/contacts/${entry.contact_id}`}>{entry.contact_name}</Link>
  return null
}

function FollowUps({ followUps, today }: { followUps: DashboardData['follow_ups']; today: string }) {
  return (
    <div className="panel" data-testid="follow-ups">
      <div className="panel-head">
        <h2>Follow-ups</h2>
        <div className="counts">
          {followUps.overdue > 0 && <span className="count overdue">{followUps.overdue} overdue</span>}
          <span className="count soon">{followUps.coming_up} coming up</span>
        </div>
      </div>
      {followUps.items.length === 0 ? (
        <p className="empty-line">No follow-ups due.</p>
      ) : (
        <ul className="list followups" tabIndex={0} aria-label="Follow-ups, overdue first">
          {followUps.items.map((item: FollowUp) => (
            <li key={item.id}>
              <DoneCheckbox id={item.id} done={item.done} about={item.description} label={false} />
              <div>
                <div className="item-title">{item.description}</div>
                <div className="item-meta">
                  <BelongsTo entry={item} />
                </div>
              </div>
              <span className={`when${item.follow_up_state === 'overdue' ? ' late' : ''}`}>
                {formatDayShort(item.follow_up_date!, today)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Recent({ entries, today }: { entries: RecentEntry[]; today: string }) {
  return (
    <div className="panel" data-testid="recent">
      <div className="panel-head">
        <h2>Recent activity</h2>
      </div>
      {entries.length === 0 ? (
        <p className="empty-line">Nothing logged yet.</p>
      ) : (
        <ul className="list activity">
          {entries.map((entry) => (
            <li key={`${entry.kind}-${entry.id}`}>
              {entry.kind === 'activity' ? (
                <span className={`tag ${entry.type.toLowerCase()}`}>{entry.type}</span>
              ) : (
                <span className="tag stage">Stage</span>
              )}
              <div>
                <div className="item-title">
                  {entry.kind === 'activity'
                    ? entry.description
                    : `Moved from ${entry.from_stage} to ${entry.to_stage}`}
                </div>
                <div className="item-meta">
                  <BelongsTo entry={entry} />
                </div>
              </div>
              <span className="when">{formatDayShort(entry.when, today)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
