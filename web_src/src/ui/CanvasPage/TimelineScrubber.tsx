import { useMemo } from "react";

type TimelineScrubberProps = {
  runStartTime: Date;
  runEndTime: Date;
  playheadTime: Date;
  onChange: (time: Date) => void;
  tickTimes?: Date[];
};

function toSliderValue(startMs: number, endMs: number, valueMs: number) {
  if (endMs <= startMs) return 100;
  return Math.max(0, Math.min(100, ((valueMs - startMs) / (endMs - startMs)) * 100));
}

export function TimelineScrubber({
  runStartTime,
  runEndTime,
  playheadTime,
  onChange,
  tickTimes = [],
}: TimelineScrubberProps) {
  const startMs = runStartTime.getTime();
  const endMs = runEndTime.getTime();
  const playheadPercent = toSliderValue(startMs, endMs, playheadTime.getTime());
  const markers = useMemo(
    () =>
      tickTimes
        .map((time) => time.getTime())
        .filter((time) => time >= startMs && time <= endMs)
        .map((time) => ({ key: `${time}`, percent: toSliderValue(startMs, endMs, time) })),
    [endMs, startMs, tickTimes],
  );

  return (
    <div className="pointer-events-auto absolute right-4 bottom-4 left-4 z-20 rounded-lg border border-slate-200 bg-white/95 px-4 py-2 shadow-lg backdrop-blur">
      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-600">
        <span>Timeline</span>
        <span>{playheadTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
      </div>
      <div className="relative">
        {markers.map((marker) => (
          <span
            key={marker.key}
            className="pointer-events-none absolute top-1/2 h-2 w-px -translate-y-1/2 bg-slate-300"
            style={{ left: `calc(${marker.percent}% - 1px)` }}
          />
        ))}
        <input
          type="range"
          min={0}
          max={100}
          step={0.1}
          value={playheadPercent}
          onChange={(event) => {
            const nextPercent = Number(event.target.value) / 100;
            const nextMs = startMs + (endMs - startMs) * nextPercent;
            onChange(new Date(nextMs));
          }}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600"
        />
      </div>
    </div>
  );
}
