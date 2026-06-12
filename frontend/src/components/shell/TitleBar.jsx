import React from "react";
import { useSession } from "../../lib/session";
import { Minus, Square, X, Save, RotateCcw, RotateCw, Settings, ChevronUp, HelpCircle, Search } from "lucide-react";

export default function TitleBar() {
  const { session, logout } = useSession();
  const env = session?.environment || "DEV";
  const dbName = session?.db_name || "Eurodat507_EU_ESM_AS10";
  const host = "ITWW007LAP28947";
  const title = `WU5V, eSM Stable (${dbName} on ${host}) IT/${env}`;

  return (
    <div className="titlebar h-7 flex items-center justify-between text-[11px] select-none shrink-0" data-testid="titlebar">
      <div className="flex items-center gap-1 px-1.5 h-full">
        <button className="qat-btn" title="Save" data-testid="qat-save"><Save className="size-3" /></button>
        <button className="qat-btn" title="Refresh" data-testid="qat-refresh"><RotateCw className="size-3" /></button>
        <button className="qat-btn" title="Undo" data-testid="qat-undo"><RotateCcw className="size-3" /></button>
        <button className="qat-btn" title="Settings" data-testid="qat-settings"><Settings className="size-3" /></button>
        <button className="qat-btn" title="Warning" data-testid="qat-warn"><span className="text-amber-300">⚠</span></button>
        <span className="mx-1 w-px h-3 bg-white/30" />
        <button className="qat-btn"><ChevronUp className="size-3" /></button>
      </div>

      <div className="absolute left-1/2 -translate-x-1/2 text-white/95 text-[12px] font-normal pointer-events-none">
        {title}
      </div>

      <div className="flex items-center h-full">
        <button className="w-10 h-full hover:bg-white/20 grid place-items-center" data-testid="title-minimize">
          <Minus className="size-3.5" />
        </button>
        <button className="w-10 h-full hover:bg-white/20 grid place-items-center" data-testid="title-maximize">
          <Square className="size-3" />
        </button>
        <button onClick={logout} className="w-10 h-full hover:bg-red-600 grid place-items-center" data-testid="title-close">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
