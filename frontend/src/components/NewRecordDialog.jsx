import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "./ui/dialog";
import { api } from "../lib/api";
import { toast } from "sonner";

/**
 * NewRecordDialog
 *   open, onOpenChange, title, fields: [{key,label,type,options?}], collection,
 *   onSaved(record), defaults: {...}
 *
 * Submits POST /api/{collection}/create and calls onSaved with the new record.
 */
export default function NewRecordDialog({ open, onOpenChange, title, fields, collection, onSaved, defaults = {} }) {
  const [vals, setVals] = useState(defaults);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) =>
    setVals((v) => ({ ...v, [k]: e?.target ? e.target.value : e }));

  const submit = async () => {
    setSaving(true);
    try {
      const { data } = await api.post(`/${collection}/create`, vals);
      toast.success(`${title.replace(/^New\s*/i, "")} created`);
      onSaved?.(data);
      setVals(defaults);
      onOpenChange(false);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl" data-testid={`new-${collection}-dialog`}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2.5 mt-2">
          {fields.map((f) => (
            <div key={f.key} className="grid grid-cols-[150px_1fr] items-center gap-3">
              <label className="text-[12.5px] text-slate-700">{f.label}{f.required ? " *" : ""}</label>
              {f.type === "select" ? (
                <select
                  value={vals[f.key] || ""}
                  onChange={set(f.key)}
                  className="h-8 px-2 border border-[#c8c0a8] bg-white text-[13px] focus:outline-none focus:border-[#4a7cb8]"
                  data-testid={`new-field-${f.key}`}
                >
                  <option value="">— select —</option>
                  {(f.options || []).map((o) => (
                    <option key={o.value || o} value={o.value || o}>{o.label || o}</option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  value={vals[f.key] || ""}
                  onChange={set(f.key)}
                  className="px-2 py-1 border border-[#c8c0a8] text-[13px] focus:outline-none focus:border-[#4a7cb8] min-h-[60px]"
                  data-testid={`new-field-${f.key}`}
                />
              ) : (
                <input
                  type={f.type || "text"}
                  value={vals[f.key] || ""}
                  onChange={set(f.key)}
                  placeholder={f.placeholder}
                  className="h-8 px-2 border border-[#c8c0a8] text-[13px] mono focus:outline-none focus:border-[#4a7cb8]"
                  data-testid={`new-field-${f.key}`}
                />
              )}
            </div>
          ))}
        </div>
        <DialogFooter className="mt-4">
          <button
            onClick={() => onOpenChange(false)}
            className="px-3 h-8 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12.5px]"
            data-testid={`new-${collection}-cancel`}
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={saving}
            className="px-4 h-8 bg-[#4a7cb8] hover:bg-[#3a6ca8] text-white text-[12.5px] disabled:opacity-50"
            data-testid={`new-${collection}-save`}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
