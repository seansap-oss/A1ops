# A1Ops

A multi-branch operations PWA and a separate Capacitor 6 Android project. This is a local integration build with demo data. See [PROJECT.md](PROJECT.md) for verification and outstanding production work.

## Windows setup

Use Node 24 and PowerShell. For a fresh checkout only, run

```powershell
git clone https://github.com/seansap-oss/A1ops.git "D:\Oneapp Ai assistant"
```

From the existing checkout, use two terminals.

```powershell
Set-Location "D:\Oneapp Ai assistant"
npm.cmd ci --prefix apps/api
npm.cmd ci --prefix apps/web
if (!(Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
npm.cmd --prefix apps/api run dev
```

```powershell
Set-Location "D:\Oneapp Ai assistant"
npm.cmd --prefix apps/web run dev
```

Open [Mission Control](http://localhost:5173/admin), [Company ERP](http://localhost:5173/company), [Field](http://localhost:5173/app) or [Platform](http://localhost:5173/landing). The Vite server proxies the API on port 4000. Use localhost consistently. Restart previously running servers after upgrading. The API uses one local PostgreSQL data directory per checkout. Run a single instance against it.

By default, developer and company routes use a local operator with test privileges. Do not expose these ports through a public tunnel. Production requires an authenticated Supabase setup described in [SECURITY.md](SECURITY.md). See [Android instructions](apps/mobile-apk/README-APK-BUILD.md).

## Publish reviewed changes

```powershell
git remote get-url origin
git status -sb
git add .gitignore README.md ARCHITECTURE.md SECURITY.md PROJECT.md PRODUCT.md apps supabase tests
git diff --cached --stat
git commit -m "Connect A1Ops consoles, ERP transactions and Android field client"
git push origin HEAD
```

The expected origin is https://github.com/seansap-oss/A1ops.git. Review pre-existing edits and keep secrets, local databases, signing keys and APK binaries out of Git.

## Web testing

The root URL and /landing show the landing page. Vercel uses the demo build with sample records in session storage. The pricing function is the only public API. Local development uses the full API. Keep Android builds separate and only run them on explicit request.
