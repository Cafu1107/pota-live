/** Last results as small win/loss dots, oldest first, newest on the right. */
export function FormDots({ form, count = 5 }: { form?: boolean[]; count?: number }) {
  const last = (form ?? []).slice(-count);
  if (!last.length) return <span />;
  const label = `Last ${last.length}: ${last.map((w) => (w ? 'won' : 'lost')).join(', ')}`;
  return (
    <span className="form-dots" role="img" aria-label={label}>
      {last.map((w, i) => (
        <span key={i} className={`form-dot ${w ? 'form-win' : 'form-loss'}`} />
      ))}
    </span>
  );
}
