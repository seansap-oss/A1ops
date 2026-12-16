import { useEffect, useState } from "react";
import { api, native, base, demo } from "./client";
import { BrandMark } from "./components/BrandMark";
import { ThemeMode } from "./components/ThemeSwitcher";
import { LandingPage } from "./components/LandingPage";
import { SuperAdminConsole } from "./components/SuperAdminConsole";
import { CompanyAdminConsole } from "./components/CompanyAdminConsole";
import { Workspace } from "./components/Workspace";
import { LogOut } from "lucide-react";
function Login() {
  const [mode, set] = useState("Password"),
    [error, report] = useState("");
  return (
    <main className="grid place-items-center min-h-screen p-4">
      <form
        className="panel stack w-full max-w-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          try {
            await api(
              "auth/" +
                (mode === "Password"
                  ? "login"
                  : mode === "Code"
                    ? "otp/verify"
                    : "otp/request"),
              data,
            );
            if (mode === "OTP") set("Code");
            else location.assign("/");
          } catch (e: any) {
            report(e.message);
          }
        }}
      >
        <BrandMark />
        <h1>Sign in</h1>
        <input
          required
          name={mode === "Password" ? "email" : "identifier"}
          placeholder={
            mode === "Password" ? "Username or email" : "Email or mobile (+91…)"
          }
        />
        {mode === "Password" && (
          <input
            required
            type="password"
            name="password"
            placeholder="Password"
          />
        )}
        {mode === "Code" && (
          <input
            required
            name="token"
            pattern="[0-9]{6}"
            placeholder="6-digit code"
          />
        )}
        <button className="primary">
          {mode === "OTP" ? "Request code" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => set(mode === "Password" ? "OTP" : "Password")}
        >
          Use {mode === "Password" ? "one-time code" : "password"}
        </button>
        <a className="control text-center" href={base + "/api/auth/google"}>
          Continue with Google
        </a>
        <p role="alert">{error}</p>
        <a href="/landing">Back to platform</a>
      </form>
    </main>
  );
}
export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(
    () => localStorage.desk_theme || "light",
  );
  const [session, set] = useState<any>(null);
  useEffect(() => {
    localStorage.desk_theme = theme;
    const media = matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    }
    apply();
    media.addEventListener("change", apply);
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute(
        "content",
        getComputedStyle(document.body).backgroundColor,
      );
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    if (
      location.pathname === "/landing" ||
      (!native && location.pathname === "/")
    )
      return;
    api("auth/me")
      .then(set)
      .catch(() => set(false));
  }, []);
  const path = location.pathname;
  const props = {
    theme,
    onThemeChange: setTheme,
    onNavigate: (path: string) => location.assign(path),
  };
  if (path === "/landing" || (!native && path === "/"))
    return <LandingPage {...props} />;
  if (session === null)
    return (
      <div className="p-8">
        <BrandMark />
      </div>
    );
  if (!session) return <Login />;
  const dev = session.role === "developer_super_admin",
    ops = [
      "company_owner",
      "ops_manager",
      "branch_lead",
      "accountant",
    ].includes(session.role);
  return (
    <>
      {demo && (
        <div className="text-center text-xs bg-elevated py-2">
          Web demo · Sample data in this tab ·{" "}
          <a className="underline" href="/landing">
            Landing page
          </a>
        </div>
      )}
      {!session.testing && (
        <div className="flex justify-end p-2">
          <button
            className="flex items-center gap-2 text-xs"
            onClick={async () => {
              await api("auth/logout", {});
              location.reload();
            }}
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      )}
      {native || path === "/app" || (!dev && !ops) ? (
        <Workspace {...props} field dev={dev} />
      ) : path === "/company" || path === "/manager" || !dev ? (
        <Workspace {...props} dev={dev} />
      ) : (
        <SuperAdminConsole {...props} />
      )}
    </>
  );
}
