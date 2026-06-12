import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { toast } from "sonner";
import { Loader2, ShieldCheck, FlaskConical } from "lucide-react";

const ENV_COLORS = {
  DEV: "bg-emerald-500",
  QA: "bg-amber-500",
  PROD: "bg-red-500",
  AS01: "bg-violet-500",
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useSession();
  const [env, setEnv] = useState("DEV");
  const [bus, setBus] = useState([]);
  const [langs, setLangs] = useState([]);
  const [form, setForm] = useState({
    operator_code: "AS01",
    business_unit_id: "",
    language: "en",
    password: "",
    target_operator_code: "",
  });
  const [loading, setLoading] = useState(false);
  const [loadingSplash, setLoadingSplash] = useState(false);

  useEffect(() => {
    api.get("/auth/bootstrap").then(({ data }) => {
      setBus(data.business_units);
      setLangs(data.languages);
      if (data.business_units?.[0])
        setForm((f) => ({ ...f, business_unit_id: data.business_units[0].id }));
    });
  }, []);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login({ ...form, environment: env });
      setLoadingSplash(true);
      setTimeout(() => navigate("/shell/home"), 1400);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  if (loadingSplash) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-950 text-white bg-grid relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/40 via-slate-950 to-violet-900/30" />
        <div className="relative z-10 flex flex-col items-center gap-6 px-8">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-md bg-[#0056B3] grid place-items-center">
              <FlaskConical className="size-7 text-white" />
            </div>
            <div className="text-left">
              <div className="text-2xl font-semibold tracking-tight">Eurofins eSM</div>
              <div className="text-xs text-slate-400 mono">Electronic Study Management · v1.0.0</div>
            </div>
          </div>
          <div className="w-80">
            <div className="h-1 bg-slate-800 rounded overflow-hidden">
              <div className="h-full bg-[#0056B3] animate-[load_1.2s_ease-in-out_forwards]" style={{ width: "100%" }} />
            </div>
            <div className="mt-2 text-xs text-slate-400 mono flex items-center gap-2">
              <Loader2 className="size-3 animate-spin" /> Loading plugins…
            </div>
          </div>
        </div>
        <style>{`@keyframes load { from { width: 0% } to { width: 100% } }`}</style>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] bg-white" data-testid="login-page">
      <div className="relative hidden lg:block">
        <img
          src="https://images.unsplash.com/photo-1651925308990-2c3d2d575e93?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzV8MHwxfHNlYXJjaHwxfHxjb3Jwb3JhdGUlMjBidXNpbmVzcyUyMGJ1aWxkaW5nJTIwYmx1ZSUyMGdsYXNzJTIwYWJzdHJhY3R8ZW58MHx8fHwxNzgxMjMwODc5fDA&ixlib=rb-4.1.0&q=85"
          alt="Eurofins"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0056B3]/85 via-slate-900/75 to-slate-950/90" />
        <div className="relative z-10 h-full flex flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-white text-[#0056B3] grid place-items-center">
              <FlaskConical className="size-6" />
            </div>
            <div>
              <div className="text-lg font-semibold leading-tight">Eurofins eSM</div>
              <div className="text-[11px] text-slate-300 mono">Electronic Study Management</div>
            </div>
          </div>
          <div className="space-y-4">
            <h1 className="text-3xl font-semibold leading-tight max-w-md">
              Laboratory Information Management built for regulated science.
            </h1>
            <p className="text-sm text-slate-300 max-w-md">
              GLP/GxP compliant workflows · Multi-environment study control · Full audit trail.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-300 mono">
              <ShieldCheck className="size-4 text-emerald-400" /> Connected to{" "}
              <span className="text-white">Eurodat507_EU_ESM_AS10</span>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 mono">© 2026 Eurofins Scientific · All rights reserved</div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 lg:p-12 bg-slate-50">
        <form onSubmit={submit} className="w-full max-w-md space-y-5" data-testid="login-form">
          <div className="space-y-1">
            <div className="text-xs text-slate-500 mono uppercase tracking-wider">Secure Login</div>
            <h2 className="text-2xl font-semibold tracking-tight">Sign in to eSM</h2>
            <p className="text-sm text-slate-500">Use your Operator Code to access the workspace.</p>
          </div>

          <div className="grid grid-cols-4 gap-1 border border-slate-300 rounded-sm p-1 bg-white">
            {["DEV", "QA", "PROD", "AS01"].map((e) => (
              <button
                type="button"
                key={e}
                onClick={() => setEnv(e)}
                data-testid={`env-tab-${e}`}
                className={`text-xs px-2 py-1.5 rounded-sm transition-colors ${
                  env === e ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${ENV_COLORS[e]}`} />
                {e}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Operator Code</Label>
              <Input
                data-testid="login-operator-code"
                value={form.operator_code}
                onChange={set("operator_code")}
                placeholder="AS01"
                className="h-9 mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Business Unit</Label>
                <Select
                  value={form.business_unit_id}
                  onValueChange={set("business_unit_id")}
                >
                  <SelectTrigger className="h-9" data-testid="login-bu-trigger">
                    <SelectValue placeholder="Select BU" />
                  </SelectTrigger>
                  <SelectContent>
                    {bus.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Language</Label>
                <Select value={form.language} onValueChange={set("language")}>
                  <SelectTrigger className="h-9" data-testid="login-lang-trigger">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {langs.map((l) => (
                      <SelectItem key={l.code} value={l.code}>
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {env !== "DEV" && (
              <div className="space-y-1">
                <Label className="text-xs">Password</Label>
                <Input
                  type="password"
                  data-testid="login-password"
                  value={form.password}
                  onChange={set("password")}
                  placeholder="••••••••"
                  className="h-9"
                />
              </div>
            )}
            {env === "QA" && (
              <div className="space-y-1">
                <Label className="text-xs">Target Operator (Impersonation)</Label>
                <Input
                  data-testid="login-target-operator"
                  value={form.target_operator_code}
                  onChange={set("target_operator_code")}
                  placeholder="MD02"
                  className="h-9 mono"
                />
              </div>
            )}
          </div>

          <Button
            type="submit"
            className="w-full h-10 bg-[#0056B3] hover:bg-[#004494] rounded-sm"
            disabled={loading}
            data-testid="login-submit"
          >
            {loading ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
            Sign in to {env}
          </Button>

          <div className="rounded-sm border border-slate-200 bg-white p-3 text-xs space-y-1 mono">
            <div className="text-slate-500 uppercase tracking-wider text-[10px]">Demo Accounts</div>
            <div>AS01 / eurofins123 — Senior Study Director</div>
            <div>MD02 / eurofins123 — Quality Manager</div>
            <div>JM03 / eurofins123 — Lab Technician</div>
            <div className="text-slate-500 pt-1">DEV mode: any operator + BU, no password.</div>
          </div>
        </form>
      </div>
    </div>
  );
}
