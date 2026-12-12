import { useEffect, useState } from 'react';

/** Rolling frames-per-second, measured with requestAnimationFrame and shown twice a second. */
export default function FpsMeter() {
  const [fps, setFps] = useState(null);
  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf;
    const loop = (now) => {
      frames += 1;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <span className="fps" title="Frames per second">
      {fps ?? '–'} fps
    </span>
  );
}
