# Worker Lite and Manager Desk testing

Use /company#Access to select a staff member and assign modules. Link a real user account in Staff before testing a separate login. The company owner controls grants. Super Admin sets the manager allowance. Existing company roles also govern finance and radio APIs.

In the public demo, keep one tab and navigate from /company#Announcements to /app in the same tab. Data is sample data stored in that tab. Use /company#Chat for the office and /app#Chat for the worker. Hold the microphone, then release to send. Hands-free mode requires speech support, microphone permission and an active chat. Say yes to start, over to send, or cancel. Test while stationary.

## Local reports

Use /company#Storage to choose the interval, morning brief and optional folder. Device copies need the app open. Browser folder writes require a compatible browser and permission. Protect the folder as reports may include locations. Operational reports include jobs, staff assignments and updates. They are not database backups.

The local test API writes under apps/api/.checks/reports. For continuous production reporting run one persistent API instance with WORKER=true and REPORT_DIR on a private writable volume outside the checkout. Each tenant gets latest.json, a daily file overwritten during the day and sync.json. Set a retention policy on the volume.

## Optional delivery

Keep all credentials in server environment settings. Testing mode and the public demo do not deliver external pushes or upload to cloud drives.

- Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT on the persistent API. Enable notifications on each device over HTTPS. Test a scheduled announcement with the screen locked. A powered-off phone cannot receive live alerts.
- Enter authorized folder links under Storage. The worker saves locally first and attempts Google Drive then OneDrive. Configure REPORT_TENANT with the matching tenant UUID. Use one tenant per cloud credential configuration.
- Set REPORT_GOOGLE_FOLDER to the Drive folder ID and REPORT_GOOGLE_TOKEN to a write-authorized access token. Each upload creates a file. Monitor quota.
- Set REPORT_ONEDRIVE_LINK to the exact configured link, REPORT_ONEDRIVE_FOLDER to the Microsoft Graph drive item ID and REPORT_MICROSOFT_TOKEN to a write-authorized access token. The daily file is replaced.
- Provision token renewal externally and restart the service with refreshed credentials before expiry. Check Storage for authorization and retry status. Verify both destinations before depending on remote copies.
