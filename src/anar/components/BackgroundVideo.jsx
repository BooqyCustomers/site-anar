import { useEffect, useState } from 'react';
import { motionAllowed, reducedMotionQuery } from '../lib/motionPreference';

/**
 * Startsidans bakgrund (ägaren 2026-12-10): ersätter kebab.gif (7,6 MB, 832 x 464 px) med en poster-bild (WebP, 79 kB) och en
 * video (MP4 335 kB och WebM 348 kB, samma 125 bildrutor och 5,2 s, ljudlös, loopar).
 *
 * Posterbilden är alltid med och är det som ritas först (och sidans största bild för LCP). Videon läggs ovanpå först efter
 * att sidan har laddats färdigt, så att den inte konkurrerar med det som behövs för att sidan ska gå att använda. Ingen video
 * alls, bara posterbilden, när gästen har bett om mindre rörelse eller slagit på Spara data (lib/motionPreference.ts); den
 * följer rörelseinställningen medan sidan är öppen. Videon är dekorativ: dold för skärmläsare och utanför tabbordningen.
 *
 * Båda lagren har klassen landing-bg (landing.css): fast, täcker skärmen med object-fit: cover.
 */
export default function BackgroundVideo({ poster, webm, mp4, position = '', priority = 'high' }) {
  const [allowed, setAllowed] = useState(motionAllowed);
  const [loaded, setLoaded] = useState(() => typeof document !== 'undefined' && document.readyState === 'complete');
  const style = position ? { objectPosition: position } : undefined;

  useEffect(() => {
    const query = reducedMotionQuery();
    if (!query) return undefined;
    const onChange = () => setAllowed(motionAllowed());
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (loaded) return undefined;
    const onLoad = () => setLoaded(true);
    window.addEventListener('load', onLoad, { once: true });
    return () => window.removeEventListener('load', onLoad);
  }, [loaded]);

  return (
    <>
      <img
        className="landing-bg"
        src={poster}
        width={832}
        height={464}
        alt=""
        aria-hidden="true"
        decoding="async"
        fetchPriority={priority}
        style={style}
      />
      {allowed && loaded && (
        <video
          className="landing-bg"
          poster={poster}
          width={832}
          height={464}
          autoPlay
          muted
          loop
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          preload="auto"
          tabIndex={-1}
          aria-hidden="true"
          style={style}
        >
          <source src={mp4} type="video/mp4" />
          <source src={webm} type="video/webm" />
        </video>
      )}
    </>
  );
}
