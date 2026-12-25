// A crest beside the club's name. The name already says who it is, and the toolkit's
// Avatar would read an empty label out as an image, so screen readers skip it.
import { Avatar, AvatarSize } from '@wearables-ui-toolkit/mrbd';

export function Crest({ src }: { src?: string }) {
  return (
    <span className="contents" aria-hidden="true">
      <Avatar src={src} alt="" size={AvatarSize.XSMALL} />
    </span>
  );
}
