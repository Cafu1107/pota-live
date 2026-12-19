// Player portraits. The feeds send cut-out photos (transparent background):
// TBF as full-length figures (~1:2.2), EuroLeague waist-up (3:4). A plain
// circular crop of those shows a jersey, not a face, so the photo is scaled
// to its head-and-shoulders region from its real aspect ratio, over a wash of
// the team color, with the club crest as the Avatar badge.
import { Avatar, AvatarSize, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd';
import { useState, type CSSProperties } from 'react';
import { wash } from '../pota/lib/color';

/** Height / width of photos already measured, so lists don't re-flash. */
const ratios = new Map<string, number>();

/** Share of the photo's width the circle shows, by aspect ratio. */
function cropWidth(ratio: number): number {
  if (ratio > 1.7) return 0.55; // full-length figure
  if (ratio > 1.2) return 0.6; // waist-up portrait
  return 1; // already a headshot
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '');
}

export interface HeadshotProps {
  photo?: string;
  name: string;
  /** Team identity color (hex) for the backdrop. */
  color?: string;
  /** Club crest shown as the badge. */
  crest?: string;
  size?: AvatarSize;
  className?: string;
}

export function HeadshotContent({ photo, name, color }: Pick<HeadshotProps, 'photo' | 'name' | 'color'>) {
  const [ratio, setRatio] = useState<number | undefined>(() => (photo ? ratios.get(photo) : undefined));
  const [failed, setFailed] = useState(false);
  const backdrop: CSSProperties = color ? { background: wash(color, 0.38) } : {};

  let imgStyle: CSSProperties = { opacity: 0 };
  if (ratio !== undefined) {
    const f = cropWidth(ratio);
    const w = 100 / f;
    imgStyle =
      f === 1
        ? { inlineSize: '100%', blockSize: '100%', objectFit: 'cover', objectPosition: '50% 20%' }
        : { inlineSize: `${w}%`, insetInlineStart: `${-(w - 100) / 2}%`, insetBlockStart: '2%' };
  }

  return (
    <span className="headshot" style={backdrop}>
      {photo && !failed ? (
        <img
          className="headshot-img"
          src={photo}
          alt=""
          draggable={false}
          style={imgStyle}
          onLoad={(e) => {
            const el = e.currentTarget;
            if (!el.naturalWidth) return;
            const r = el.naturalHeight / el.naturalWidth;
            ratios.set(photo, r);
            setRatio(r);
          }}
          onError={() => setFailed(true)}
        />
      ) : (
        <TextView as="span" textStyle={TextStyle.LABEL_EMPHASIZED} className="headshot-initials">
          {initials(name).toUpperCase()}
        </TextView>
      )}
    </span>
  );
}

export function Headshot({ photo, name, color, crest, size = AvatarSize.MEDIUM, className }: HeadshotProps) {
  return (
    <Avatar
      className={className}
      size={size}
      alt={name}
      primaryContent={<HeadshotContent photo={photo} name={name} color={color} />}
      badgeImageSrc={crest}
    />
  );
}
