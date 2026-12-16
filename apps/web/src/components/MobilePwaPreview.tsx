import React, { useState } from "react";
import { MapPin, Mic, Camera, CheckCircle2, Lock } from "lucide-react";

export const MobilePwaPreview: React.FC = () => {
  const [gpsOn, setGpsOn] = useState(true);
  const [recording, setRecording] = useState(false);
  const [audioCount, setAudioCount] = useState(1);
  const [returnedToBase, setReturnedToBase] = useState(false);

  const handleReleaseTalk = () => {
    if (recording) {
      setRecording(false);
      setAudioCount((c) => c + 1);
    }
  };

  return (
    <div className="max-w-sm mx-auto rounded-[2rem] border-4 border-steel-700 bg-steel-950 text-slate-100 p-4 shadow-2xl space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>9:41</span>
        <span className="font-semibold text-ambercore">A1Ops Field PWA / APK</span>
        <span>5G • 94%</span>
      </div>

      {/* Mandatory GPS Banner */}
      <div
        className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
          gpsOn
            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
            : "bg-rose-500/15 border-rose-500/40 text-rose-300"
        }`}
      >
        <div className="flex items-center gap-2 font-semibold">
          <MapPin className="w-4 h-4" />
          {gpsOn ? "GPS LOCKED ON • LIVE TRACKING" : "GPS OFF • APP LOCKED"}
        </div>
        <button
          onClick={() => setGpsOn(!gpsOn)}
          className="underline text-[11px]"
        >
          {gpsOn ? "Simulate Off" : "Turn On"}
        </button>
      </div>

      {!gpsOn ? (
        <div className="py-12 text-center space-y-2">
          <Lock className="w-10 h-10 text-rose-400 mx-auto" />
          <p className="font-semibold text-sm">Mandatory GPS Required</p>
          <p className="text-xs text-slate-400">
            Turn GPS back on to view tasks, upload photos, or log duty hours.
          </p>
        </div>
      ) : (
        <>
          <div className="p-3.5 rounded-xl bg-steel-900 border border-steel-700 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-ambercore font-bold">
              Active Site Task #JCB-4820
            </p>
            <p className="text-sm font-semibold">Hydraulic Cylinder Seal Repair</p>
            <p className="text-xs text-slate-400">12.4 km • ETA 18 min • Local SQLite Active</p>
          </div>

          <button className="w-full py-2.5 rounded-xl bg-steel-800 border border-steel-700 text-xs font-medium flex items-center justify-center gap-2">
            <Camera className="w-4 h-4 text-ambercore" /> Capture Site Photo / 10s Video
          </button>

          {/* Hold-to-Talk No-Delete Walkie-Talkie */}
          <div className="p-4 rounded-xl bg-steel-900 border border-steel-700 text-center space-y-2">
            <p className="text-[11px] text-slate-400">
              Opus 128kbps Walkie-Talkie • Locked on Release (No Delete)
            </p>
            <button
              onMouseDown={() => setRecording(true)}
              onMouseUp={handleReleaseTalk}
              onTouchStart={() => setRecording(true)}
              onTouchEnd={handleReleaseTalk}
              className={`w-24 h-24 rounded-full mx-auto flex flex-col items-center justify-center font-bold text-xs transition ${
                recording
                  ? "bg-rose-500 text-white scale-95 ring-4 ring-rose-500/40"
                  : "bg-ambercore text-steel-950 ring-4 ring-ambercore/25"
              }`}
            >
              <Mic className="w-7 h-7 mb-1" />
              {recording ? "RECORDING" : "HOLD TALK"}
            </button>
            <p className="text-[11px] text-emerald-400">
              {audioCount} locked audio log(s) saved to Job Card
            </p>
          </div>

          <button
            onClick={() => setReturnedToBase(true)}
            className={`w-full py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 ${
              returnedToBase
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "bg-ambercore text-steel-950"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {returnedToBase ? "REPORTED • RETURNING TO BASE" : "TASK DONE • RETURNING TO BASE"}
          </button>
        </>
      )}
    </div>
  );
};
