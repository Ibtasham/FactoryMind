import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Download,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import {
  DesResult,
  DesTransitionCategory,
  DesTransitionLogEntry,
  formatDesTimestamp,
  sliceDesTransitionsAtTime,
} from '../../engine/desEngine';
import { fmtInt } from '../../engine/formatters';
import { toCSV } from '../../store/store';
import { Button, EmptyState, Input, Panel, Select, downloadFile } from '../ui/Primitives';

export interface SimulationLogPlaybackState {
  simTimeMin: number;
  playing: boolean;
  speed: number;
}

interface SimulationLogsPanelProps {
  desResult: DesResult;
  playback: SimulationLogPlaybackState;
  onChangePlayback: React.Dispatch<React.SetStateAction<SimulationLogPlaybackState>>;
  reduceMotion?: boolean;
  onNotify?: (message: string) => void;
}

const STATE_BADGE_CLS: Record<string, string> = {
  BUSY: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  DONE: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  IN_STOCK: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  ON_SHIFT: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  OBSERVING: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  SETUP: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/35',
  QUEUED: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/35',
  QUEUED_NEXT: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/35',
  STAGED: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-400/40',
  IDLE: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-400/35',
  OFF_SHIFT: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-400/40',
  BLOCKED: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  REWORK: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  MAT_WAIT: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  ON_ORDER: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35',
  PM: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40',
  DOWN: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
  SCRAP: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
  REJECTED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
};

const CATEGORY_LABEL: Record<DesTransitionCategory, string> = {
  arrival: 'Arrival',
  dispatch: 'Dispatch',
  routing: 'Routing',
  reliability: 'Reliability',
  material: 'Material',
  shift: 'Shift',
  system: 'System',
};

const CATEGORY_DOT_CLS: Record<DesTransitionCategory, string> = {
  arrival: 'bg-sky-500',
  dispatch: 'bg-emerald-500',
  routing: 'bg-indigo-500',
  reliability: 'bg-rose-500',
  material: 'bg-amber-500',
  shift: 'bg-slate-400',
  system: 'bg-slate-500',
};

function badgeClassForState(state?: string): string {
  if (!state) return 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-400/30';
  return STATE_BADGE_CLS[state] || 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-400/35';
}

export const SimulationLogsPanel: React.FC<SimulationLogsPanelProps> = ({
  desResult,
  playback,
  onChangePlayback,
  reduceMotion = false,
  onNotify,
}) => {
  const entries = desResult.eventLog || [];
  const [stationFilter, setStationFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoScroll, setAutoScroll] = useState<boolean>(() => !reduceMotion);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const maxLogTimeMin = useMemo(() => {
    if (!entries.length) return Math.max(1, desResult.calendarHours * 60);
    return Math.max(entries[entries.length - 1].timeMin, 0.1);
  }, [entries, desResult.calendarHours]);

  // Visible entries streamed up to current simulation clock
  const streamedEntries = useMemo(
    () => sliceDesTransitionsAtTime(entries, playback.simTimeMin),
    [entries, playback.simTimeMin]
  );

  // Filter streamed entries by station, category, and search text
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return streamedEntries.filter((ev) => {
      if (stationFilter !== 'ALL' && ev.stationId !== stationFilter) return false;
      if (categoryFilter !== 'ALL' && ev.category !== categoryFilter) return false;
      if (q) {
        const hay = `${ev.detail} ${ev.orderId ?? ''} ${ev.sku ?? ''} ${ev.stationId ?? ''} ${ev.fromState ?? ''} ${ev.toState} #${ev.jobId ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [streamedEntries, stationFilter, categoryFilter, searchQuery]);

  // Derive live station machine phase indicators strictly from streamed transition events up to simTimeMin
  const liveStationSummary = useMemo(() => {
    let shiftOn = true;
    const latestPhase = new Map<string, string>();
    const latestJob = new Map<string, string>();
    const machineEvents = new Set([
      'setup_start',
      'process_start',
      'process_done',
      'blocked',
      'unblocked',
      'rework',
      'scrap',
      'completed',
      'machine_fail',
      'repair_done',
      'pm_start',
      'pm_done',
      'material_wait',
    ]);
    for (const ev of streamedEntries) {
      if (ev.eventType === 'shift_end') {
        shiftOn = false;
      } else if (ev.eventType === 'shift_start') {
        shiftOn = true;
      }
      if (ev.stationId && machineEvents.has(ev.eventType)) {
        const mappedPhase =
          ev.eventType === 'process_done' ||
          ev.eventType === 'rework' ||
          ev.eventType === 'scrap' ||
          ev.eventType === 'completed'
            ? 'IDLE'
            : ev.toState;
        latestPhase.set(ev.stationId, mappedPhase);
        if (mappedPhase === 'IDLE' || mappedPhase === 'PM') {
          latestJob.delete(ev.stationId);
        } else if (ev.jobId != null) {
          latestJob.set(ev.stationId, `#${ev.jobId}`);
        }
      }
    }
    return desResult.stations.map((st) => ({
      id: st.id,
      name: st.name,
      state: !shiftOn ? 'OFF_SHIFT' : latestPhase.get(st.id) || 'IDLE',
      lastJob: !shiftOn ? undefined : latestJob.get(st.id),
    }));
  }, [desResult.stations, streamedEntries]);

  // Keep inner log container pinned to newest transition while streaming live
  useEffect(() => {
    if (!autoScroll || !playback.playing) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [filteredEntries.length, autoScroll, playback.playing]);

  const atEnd = entries.length > 0 && playback.simTimeMin >= maxLogTimeMin - 1e-6;
  const progressPct = maxLogTimeMin > 0 ? Math.min(100, (playback.simTimeMin / maxLogTimeMin) * 100) : 0;

  const handleTogglePlay = () => {
    if (!entries.length) return;
    onChangePlayback((prev) => {
      if (!prev.playing && prev.simTimeMin >= maxLogTimeMin - 1e-6) {
        return { ...prev, simTimeMin: 0, playing: true };
      }
      return { ...prev, playing: !prev.playing };
    });
  };

  const handleStepNext = () => {
    if (!entries.length) return;
    const nextEntry = entries.find((e) => e.timeMin > playback.simTimeMin + 1e-6);
    onChangePlayback((prev) => ({
      ...prev,
      playing: false,
      simTimeMin: nextEntry ? nextEntry.timeMin : maxLogTimeMin,
    }));
  };

  const handleReset = () => {
    onChangePlayback((prev) => ({ ...prev, playing: false, simTimeMin: 0 }));
  };

  const handleJumpEnd = () => {
    onChangePlayback((prev) => ({ ...prev, playing: false, simTimeMin: maxLogTimeMin }));
  };

  const handleExportCSV = () => {
    const rows = filteredEntries.map((ev) => [
      ev.seq,
      ev.timeMin.toFixed(3),
      formatDesTimestamp(ev.timeMin),
      ev.category,
      ev.eventType,
      ev.stationId ?? '',
      ev.machineIdx != null ? `M${ev.machineIdx + 1}` : '',
      ev.jobId != null ? `#${ev.jobId}` : '',
      ev.orderId ?? '',
      ev.sku ?? '',
      ev.fromState ?? '',
      ev.toState,
      ev.queueLen ?? '',
      ev.wip,
      ev.detail,
    ]);
    const csv = toCSV(
      [
        'Seq',
        'Time (min)',
        'Clock',
        'Category',
        'Event Type',
        'Station',
        'Machine',
        'Job',
        'Order',
        'SKU',
        'From State',
        'To State',
        'Queue',
        'WIP',
        'Detail',
      ],
      rows
    );
    downloadFile(`des-simulation-logs-${desResult.seed}.csv`, csv, 'text/csv');
    onNotify?.(`Exported ${filteredEntries.length} DES state transition rows to CSV.`);
  };

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      provenance: desResult.provenance,
      seed: desResult.seed,
      simClockMin: Number(playback.simTimeMin.toFixed(3)),
      totalCapturedEntries: entries.length,
      truncatedAtCap: desResult.eventLogTruncated,
      entries: filteredEntries,
    };
    downloadFile(
      `des-simulation-logs-${desResult.seed}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    onNotify?.(`Exported ${filteredEntries.length} DES state transition entries to JSON.`);
  };

  // Display newest-last (or cap rendered slice cleanly to last 250 visible rows for snappy DOM)
  const displayEntries: DesTransitionLogEntry[] = useMemo(() => {
    if (filteredEntries.length <= 250) return filteredEntries;
    return filteredEntries.slice(filteredEntries.length - 250);
  }, [filteredEntries]);

  return (
    <Panel
      title="Simulation Logs"
      subtitle={`Step-by-step discrete-event state transitions · Seed #${desResult.seed} · Replication #1${
        desResult.eventLogTruncated ? ` (first ${entries.length} transitions captured)` : ''
      }`}
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="sim-logs-status"
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-mono tabular-nums ${
              playback.playing
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : atEnd
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#19263a] text-slate-600 dark:text-slate-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                playback.playing ? 'bg-emerald-500' : atEnd ? 'bg-sky-500' : 'bg-slate-400'
              }`}
            />
            {playback.playing ? 'Live Stream' : atEnd ? 'Trace Complete' : 'Paused'}
          </span>
          <Button size="sm" variant="secondary" onClick={handleExportCSV} disabled={!filteredEntries.length}>
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={handleExportJSON} disabled={!filteredEntries.length}>
            <Download className="h-3.5 w-3.5" /> JSON
          </Button>
        </div>
      }
    >
      <div className="space-y-3" data-testid="simulation-logs-panel">
        {/* Real-Time Clock & Playback Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700/55 bg-slate-50/75 dark:bg-[#131d2f] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant={playback.playing ? 'primary' : 'secondary'}
              onClick={handleTogglePlay}
              disabled={!entries.length}
              aria-label={playback.playing ? 'Pause live simulation log stream' : 'Play live simulation log stream'}
            >
              {playback.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{playback.playing ? 'Pause' : atEnd ? 'Replay' : 'Play'}</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleStepNext}
              disabled={!entries.length || atEnd}
              aria-label="Step forward to next DES event"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>Step</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleReset}
              disabled={!entries.length || playback.simTimeMin <= 0}
              aria-label="Reset simulation logs to t = 0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleJumpEnd}
              disabled={!entries.length || atEnd}
              aria-label="Jump to end of captured simulation log"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">End</span>
            </Button>
          </div>

          <div className="flex-1 min-w-[160px] max-w-md flex items-center gap-2.5">
            <label htmlFor="des-log-scrubber" className="sr-only">
              Simulation log clock position (minutes)
            </label>
            <input
              id="des-log-scrubber"
              type="range"
              min={0}
              max={Number(maxLogTimeMin.toFixed(2))}
              step={Math.max(0.1, Number((maxLogTimeMin / 240).toFixed(2)))}
              value={Math.min(maxLogTimeMin, playback.simTimeMin)}
              onChange={(e) =>
                onChangePlayback((prev) => ({
                  ...prev,
                  playing: false,
                  simTimeMin: Number(e.target.value),
                }))
              }
              className="w-full accent-[var(--accent)] cursor-pointer"
              disabled={!entries.length}
            />
            <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 w-10 text-right shrink-0">
              {Math.round(progressPct)}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-24">
              <Select
                aria-label="Simulation log playback speed"
                value={playback.speed}
                onChange={(e) =>
                  onChangePlayback((prev) => ({ ...prev, speed: Number(e.target.value) || 2 }))
                }
              >
                <option value={1}>1× (5m/s)</option>
                <option value={2}>2× (15m/s)</option>
                <option value={5}>5× (45m/s)</option>
                <option value={12}>12× (120m/s)</option>
              </Select>
            </div>
            <div
              data-testid="sim-logs-clock"
              className="text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap"
            >
              t = {formatDesTimestamp(playback.simTimeMin)} ({playback.simTimeMin.toFixed(1)}m)
            </div>
          </div>
        </div>

        {/* Live Station Phase Strip synchronized with current log cursor */}
        {liveStationSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-medium text-slate-600 dark:text-slate-300 mr-1">
              Station states at t:
            </span>
            {liveStationSummary.map((st) => (
              <div
                key={st.id}
                className="inline-flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700/55 bg-white dark:bg-[#19263a] px-2 py-1 font-mono tabular-nums"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">{st.id}</span>
                <span className={`rounded border px-1.5 py-0.2 text-[10px] font-semibold ${badgeClassForState(st.state)}`}>
                  {st.state}
                </span>
                {st.lastJob && (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">{st.lastJob}</span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <div className="sm:col-span-3">
            <Select
              aria-label="Filter simulation logs by station"
              value={stationFilter}
              onChange={(e) => setStationFilter(e.target.value)}
            >
              <option value="ALL">All stations ({desResult.stations.length})</option>
              {desResult.stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.id} · {st.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Select
              aria-label="Filter simulation logs by transition category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="ALL">All transitions</option>
              <option value="arrival">Arrivals &amp; Queueing</option>
              <option value="dispatch">Machine Setup &amp; Busy</option>
              <option value="routing">Routing, Blocking &amp; Quality</option>
              <option value="reliability">Breakdowns &amp; PM</option>
              <option value="material">BOM Material &amp; ROP</option>
              <option value="shift">Shift Calendar</option>
              <option value="system">Warmup &amp; System</option>
            </Select>
          </div>
          <div className="sm:col-span-4">
            <Input
              aria-label="Search simulation logs"
              className="font-sans"
              placeholder="Filter by job #, order, SKU, state or detail…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
                className="rounded border-slate-300 accent-[var(--accent)]"
              />
              <span>Auto-scroll</span>
            </label>
          </div>
        </div>

        {/* Count Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
          <span data-testid="sim-logs-count">
            Showing {fmtInt(filteredEntries.length)} of {fmtInt(entries.length)} transitions
            {filteredEntries.length > 250 ? ' (displaying latest 250)' : ''}
          </span>
          <span>
            Horizon {desResult.calendarHours}h ({desResult.scheduledWorkingHours}h scheduled)
          </span>
        </div>

        {/* Real-Time Log Feed */}
        {!entries.length ? (
          <EmptyState
            title="No discrete-event transitions recorded"
            message={
              desResult.valid
                ? 'Adjust production orders or open arrival rates to generate discrete-event transitions.'
                : desResult.reason || 'Current DES configuration is invalid.'
            }
          />
        ) : filteredEntries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-600 dark:text-slate-300">
            {streamedEntries.length === 0
              ? 'Clock is at t = 00:00:00. Press Play or Step to stream state transitions.'
              : 'No transitions match the active station/category/search filter at this timestamp.'}
          </div>
        ) : (
          <div
            ref={scrollContainerRef}
            data-testid="sim-logs-stream"
            className="max-h-80 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700/55 bg-slate-50/50 dark:bg-[#131d2f]"
          >
            {/* Mobile Compact Cards */}
            <div className="md:hidden divide-y divide-slate-200/80 dark:divide-slate-800">
              {displayEntries.map((ev) => (
                <div key={ev.seq} className="p-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[11px]">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      #{ev.seq} · {formatDesTimestamp(ev.timeMin)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${CATEGORY_DOT_CLS[ev.category]}`} />
                      {CATEGORY_LABEL[ev.category]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    {ev.stationId && (
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {ev.stationId}
                        {ev.machineIdx != null ? ` M${ev.machineIdx + 1}` : ''}
                      </span>
                    )}
                    {ev.fromState && (
                      <span className={`rounded border px-1.5 py-0.2 text-[10px] ${badgeClassForState(ev.fromState)}`}>
                        {ev.fromState}
                      </span>
                    )}
                    {ev.fromState && <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />}
                    <span className={`rounded border px-1.5 py-0.2 text-[10px] font-semibold ${badgeClassForState(ev.toState)}`}>
                      {ev.toState}
                    </span>
                    <span className="text-slate-500 ml-auto">WIP {ev.wip}</span>
                  </div>
                  <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">{ev.detail}</div>
                </div>
              ))}
            </div>

            {/* Desktop Tabular Event Log */}
            <table className="hidden md:table w-full text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#19263a] backdrop-blur-xs border-b border-slate-200 dark:border-slate-700/55 text-left text-[11px] text-slate-600 dark:text-slate-300">
                <tr>
                  <th scope="col" className="py-2 pl-3 pr-2 font-medium w-14">Seq</th>
                  <th scope="col" className="py-2 pr-2 font-medium w-28">Sim Clock</th>
                  <th scope="col" className="py-2 pr-2 font-medium w-24">Station</th>
                  <th scope="col" className="py-2 pr-2 font-medium w-44">State Transition</th>
                  <th scope="col" className="py-2 pr-2 font-medium w-28">Entity</th>
                  <th scope="col" className="py-2 pr-2 font-medium text-right w-16">WIP</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Transition Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 font-mono tabular-nums">
                {displayEntries.map((ev) => (
                  <tr
                    key={ev.seq}
                    className="hover:bg-white/80 dark:hover:bg-slate-900/70 transition-colors"
                  >
                    <td className="py-1.5 pl-3 pr-2 text-slate-500">#{ev.seq}</td>
                    <td className="py-1.5 pr-2 whitespace-nowrap text-slate-800 dark:text-slate-200">
                      <span>{formatDesTimestamp(ev.timeMin)}</span>
                      <span className="ml-1 text-[10px] text-slate-500">({ev.timeMin.toFixed(1)}m)</span>
                    </td>
                    <td className="py-1.5 pr-2 whitespace-nowrap">
                      {ev.stationId ? (
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {ev.stationId}
                          {ev.machineIdx != null ? ` · M${ev.machineIdx + 1}` : ''}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-500 font-sans">
                          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${CATEGORY_DOT_CLS[ev.category]}`} />
                          {CATEGORY_LABEL[ev.category]}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pr-2 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 text-[10px]">
                        {ev.fromState && (
                          <>
                            <span className={`rounded border px-1.5 py-0.5 ${badgeClassForState(ev.fromState)}`}>
                              {ev.fromState}
                            </span>
                            <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                          </>
                        )}
                        <span className={`rounded border px-1.5 py-0.5 font-semibold ${badgeClassForState(ev.toState)}`}>
                          {ev.toState}
                        </span>
                      </div>
                    </td>
                    <td className="py-1.5 pr-2 whitespace-nowrap text-[11px] text-slate-700 dark:text-slate-300">
                      {ev.jobId != null ? `Job #${ev.jobId}` : ev.sku || '—'}
                      {ev.orderId ? ` · ${ev.orderId}` : ''}
                    </td>
                    <td className="py-1.5 pr-2 text-right text-slate-700 dark:text-slate-300">
                      {ev.wip}
                    </td>
                    <td className="py-1.5 pr-3 font-sans text-[11px] text-slate-700 dark:text-slate-300">
                      {ev.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Panel>
  );
};
