/**
 * ScorePreview — miniature score folio or notation excerpt at thumbnail scale.
 * Renders deterministic staff systems with safe margins so clefs, noteheads, and stems
 * never clip against the SVG viewport.
 */
function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export default function ScorePreview({ id, variant = 'excerpt', className = '' }) {
  const seed = hash(id || 'score');
  const isPage = variant === 'page';
  const systems = isPage ? 4 + (seed % 2) : 2 + (seed % 2); // 2-3 for excerpts, 4-5 for full folio page
  const systemH = 26;
  const startY = 34;
  const staffLines = [0, 5, 10, 15, 20];
  const w = isPage ? 210 : 220;
  const h = isPage ? 276 : 148; // Ensures 3 excerpt systems + bottom stems (up to y=132) have clean lower margin

  // Generate deterministic notes per system safely inset inside barlines
  const systemNotes = Array.from({ length: systems }).map((_, si) => {
    const count = 3 + (hash(id + 'sys' + si) % 4);
    const notes = [];
    for (let i = 0; i < count; i++) {
      const v = hash(id + si + 'n' + i);
      notes.push({
        x: 28 + (v % 36) + i * 16,
        y: (v % 5) * 5,
        up: v % 2 === 0,
        flag: v % 4 === 0,
      });
    }
    return notes;
  });

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`bg-surface-panel ${className}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {/* Page background */}
      <rect width={w} height={h} fill="hsl(var(--surface-panel))" />

      {/* Subtle folio binding line on left */}
      <line x1="1" y1="0" x2="1" y2={h} stroke="hsl(var(--line-subtle))" strokeWidth="2" opacity="0.6" />

      {/* Title placeholder */}
      <text x={w / 2} y="15" textAnchor="middle" fill="hsl(var(--ink-secondary))" fontSize="6" fontFamily="Georgia, serif" opacity="0.7">
        {seed % 3 === 0 ? 'Nocturne' : seed % 3 === 1 ? 'Prelude' : 'Sonata'}
      </text>
      <text x={w / 2} y="24" textAnchor="middle" fill="hsl(var(--ink-secondary))" fontSize="4" fontFamily="Georgia, serif" opacity="0.55">
        {seed % 4 === 0 ? 'Chopin' : seed % 4 === 1 ? 'Bach' : seed % 4 === 2 ? 'Beethoven' : 'Debussy'}
      </text>

      {/* Staff systems */}
      {Array.from({ length: systems }).map((_, si) => {
        const yBase = startY + si * (systemH + (isPage ? 16 : 8));
        return (
          <g key={si}>
            {/* Staff lines */}
            {staffLines.map((dy) => (
              <line key={dy} x1="16" y1={yBase + dy} x2={w - 16} y2={yBase + dy} stroke="hsl(var(--line-subtle))" strokeWidth="0.6" />
            ))}
            {/* Barlines */}
            <line x1="16" y1={yBase} x2="16" y2={yBase + 20} stroke="hsl(var(--ink-primary))" strokeWidth="0.9" />
            <line x1={w / 2} y1={yBase} x2={w / 2} y2={yBase + 20} stroke="hsl(var(--ink-primary))" strokeWidth="0.45" opacity="0.55" />
            <line x1={w - 16} y1={yBase} x2={w - 16} y2={yBase + 20} stroke="hsl(var(--ink-primary))" strokeWidth="0.9" />

            {/* Notes */}
            {systemNotes[si].map((n, i) => (
              <g key={i} fill="hsl(var(--ink-primary))">
                <ellipse cx={n.x} cy={yBase + n.y + 5} rx="3" ry="2.2" transform={`rotate(-15 ${n.x} ${yBase + n.y + 5})`} />
                <line x1={n.x + 2.8} y1={yBase + n.y + 5} x2={n.x + 2.8} y2={n.up ? yBase + n.y - 11 : yBase + n.y + 20} stroke="hsl(var(--ink-primary))" strokeWidth="0.9" />
                {n.flag && <path d={`M ${n.x + 2.8} ${n.up ? yBase + n.y - 11 : yBase + n.y + 20} q 5.5 2.5 2.8 7`} fill="none" stroke="hsl(var(--ink-primary))" strokeWidth="0.8" />}
              </g>
            ))}
          </g>
        );
      })}

      {/* Decorative marker — brand soft dot */}
      {seed % 3 === 0 && <circle cx={w - 22} cy={h - 12} r="2.2" fill="hsl(var(--brand-soft))" />}
    </svg>
  );
}
