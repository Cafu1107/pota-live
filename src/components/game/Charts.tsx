// SVG graphics for the game screens. Sizes come from viewBox units, so the
// charts scale with the panel; colors are the teams' validated identity colors.
import { TextColor, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import { FIBA_COURT, type CompareBar, type Court, type Flow, type Shot, type Side } from '../../analysis';
import { periodTag } from '../../domain';

// ---------- score margin ----------

const FW = 300;
const FH = 120;

/** Home lead above the line, away lead below, one step per basket. */
export function FlowChart({ flow, colors, label }: { flow: Flow; colors: Record<Side, string>; label: string }) {
  const maxAbs = Math.max(6, Math.ceil(Math.max(...flow.points.map((p) => Math.abs(p.m))) / 5) * 5);
  const x = (t: number) => (t / flow.total) * FW;
  const y = (m: number) => FH / 2 - (m / maxAbs) * (FH / 2 - 4);
  let d = `M 0 ${y(0)}`;
  for (const p of flow.points.slice(1)) d += ` H ${x(p.t).toFixed(2)} V ${y(p.m).toFixed(2)}`;
  const endX = x(Math.max(flow.points[flow.points.length - 1].t, flow.total));
  d += ` H ${endX.toFixed(2)}`;
  const area = `${d} V ${FH / 2} H 0 Z`;
  const id = label.replace(/[^a-z0-9]/gi, '').slice(0, 24);

  return (
    <svg className="flow-chart" viewBox={`0 0 ${FW} ${FH}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <defs>
        <clipPath id={`${id}-up`}>
          <rect x={0} y={0} width={FW} height={FH / 2} />
        </clipPath>
        <clipPath id={`${id}-down`}>
          <rect x={0} y={FH / 2} width={FW} height={FH / 2} />
        </clipPath>
      </defs>
      {flow.periodStarts.slice(1).map((s) => (
        <line key={s} className="chart-grid" x1={x(s)} x2={x(s)} y1={0} y2={FH} vectorEffect="non-scaling-stroke" />
      ))}
      <path d={area} fill={colors.home} fillOpacity={0.3} clipPath={`url(#${id}-up)`} />
      <path d={area} fill={colors.away} fillOpacity={0.3} clipPath={`url(#${id}-down)`} />
      <path d={d} fill="none" stroke={colors.home} strokeWidth={2.5} vectorEffect="non-scaling-stroke" clipPath={`url(#${id}-up)`} />
      <path d={d} fill="none" stroke={colors.away} strokeWidth={2.5} vectorEffect="non-scaling-stroke" clipPath={`url(#${id}-down)`} />
      <line className="chart-axis" x1={0} x2={FW} y1={FH / 2} y2={FH / 2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Q1…OT labels centered under each period of the flow chart. */
export function FlowAxis({ flow, leagueId }: { flow: Flow; leagueId: string }) {
  const starts = flow.periodStarts;
  return (
    <div className="flow-axis" aria-hidden="true">
      {starts.map((s, i) => {
        const end = starts[i + 1] ?? flow.total;
        return (
          <TextView
            key={s}
            as="span"
            textStyle={TextStyle.META3}
            textColor={TextColor.SECONDARY}
            style={{ flexGrow: Math.max(1, end - s) }}
          >
            {periodTag(leagueId, i + 1)}
          </TextView>
        );
      })}
    </div>
  );
}

// ---------- team comparison ----------

export function CompareRow({
  bar,
  colors,
  order = ['home', 'away'],
}: {
  bar: CompareBar;
  colors: Record<Side, string>;
  /** Display order of the sides (US leagues show the visitors first). */
  order?: [Side, Side];
}) {
  const [first, second] = order;
  const share = (s: Side) => (s === 'home' ? bar.share : 1 - bar.share);
  const value = (side: Side) => (
    <TextView
      as="span"
      textStyle={bar.better === side ? TextStyle.META1_EMPHASIZED : TextStyle.META1}
      textColor={bar.better && bar.better !== side ? TextColor.SECONDARY : TextColor.PRIMARY}
    >
      {bar[side]}
    </TextView>
  );
  return (
    <div className="compare-row" role="group" aria-label={`${bar.label}: ${bar[first]} to ${bar[second]}`}>
      <div className="compare-values">
        {value(first)}
        <TextView as="span" textStyle={TextStyle.META2} textColor={TextColor.SECONDARY}>
          {bar.label}
        </TextView>
        {value(second)}
      </div>
      <div className="compare-track" aria-hidden="true">
        {order.map((s) => (
          <span
            key={s}
            style={{ flexGrow: share(s), background: colors[s], opacity: bar.better && bar.better !== s ? 0.45 : 1 }}
          />
        ))}
      </div>
    </div>
  );
}

// ---------- shots ----------

const PAD = 0.3;

export function ShotCourt({
  shots,
  color,
  label,
  court = FIBA_COURT,
}: {
  shots: Shot[];
  color: string;
  label: string;
  court?: Court;
}) {
  const g = court;
  const hw = g.width / 2;
  // Misses first, so makes sit on top.
  const ordered = [...shots].sort((a, b) => Number(a.made) - Number(b.made));
  return (
    <svg
      className="shot-court"
      viewBox={`${-hw - PAD} ${-PAD} ${g.width + PAD * 2} ${g.half + PAD * 2}`}
      role="img"
      aria-label={label}
    >
      <g className="court-lines" fill="none">
        <rect x={-hw} y={0} width={g.width} height={g.half} />
        <rect x={-g.keyW / 2} y={0} width={g.keyW} height={g.keyL} className="court-paint" />
        <path d={`M ${-g.ftR} ${g.keyL} A ${g.ftR} ${g.ftR} 0 0 0 ${g.ftR} ${g.keyL}`} />
        <path d={`M ${-g.cornerX} 0 L ${-g.cornerX} ${g.cornerMeetY} A ${g.threeR} ${g.threeR} 0 0 0 ${g.cornerX} ${g.cornerMeetY} L ${g.cornerX} 0`} />
        <path d={`M ${-g.raR} ${g.basketY} A ${g.raR} ${g.raR} 0 0 0 ${g.raR} ${g.basketY}`} />
        <line x1={-0.9} x2={0.9} y1={g.backboardY} y2={g.backboardY} />
        <circle cx={0} cy={g.basketY} r={g.rim} />
      </g>
      {ordered.map((s, i) =>
        s.made ? (
          <circle key={i} cx={s.x} cy={s.y} r={0.32} fill={color} />
        ) : (
          <g key={i} className="shot-miss">
            <line x1={s.x - 0.2} x2={s.x + 0.2} y1={s.y - 0.2} y2={s.y + 0.2} />
            <line x1={s.x - 0.2} x2={s.x + 0.2} y1={s.y + 0.2} y2={s.y - 0.2} />
          </g>
        ),
      )}
    </svg>
  );
}
