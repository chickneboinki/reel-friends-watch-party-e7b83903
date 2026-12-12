import { useEffect, useRef, type RefObject } from "react";
export function AmbientGlow({ videoRef, enabled }: { videoRef: RefObject<HTMLVideoElement | null>; enabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!enabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let failed = false;
    const draw = () => {
      const video = videoRef.current, canvas = canvasRef.current;
      if (!video || !canvas || failed || video.readyState < 2 || video.paused || document.hidden) return;
      try { canvas.getContext("2d")?.drawImage(video, 0, 0, 48, 27); } catch { failed = true; }
    };
    const interval = setInterval(draw, 500);
    return () => clearInterval(interval);
  }, [enabled, videoRef]);
  return enabled ? <canvas ref={canvasRef} width={48} height={27} aria-hidden className="cinema-ambient pointer-events-none absolute -inset-4 -z-10 h-[calc(100%+2rem)] w-[calc(100%+2rem)]" /> : null;
}
