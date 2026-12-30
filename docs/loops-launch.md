# Product email setup

Delivery is off by default. Use a sandbox with operator-owned test addresses first. Never import existing accounts. In Loops verify a sending domain and configure two event-triggered marketing workflows. Include the provider unsubscribe footer, a verified sender address and the operator postal address in both. Respect global unsubscribe suppression. Do not add custom contact properties or tracking parameters.

## signup

**Welcome to VaxInfo**

Open VaxInfo and choose Resources. Pick one topic to explore at your own pace. You can change your email preferences in Settings at any time.

## inactive_7d

**A quick reminder from VaxInfo**

Have a moment? Open VaxInfo and explore Resources when it suits you. You can turn reminders off in Settings.

## Operations

After approval, set LOOPS_API_KEY in the worker secret store and LOOPS_ENABLED=true only on that worker. Run python -m app.services.lifecycle from backend on a daily schedule after migrations. A welcome goes to opted-in verified registrations on the next run. One reminder follows each inactive period of at least 168 hours. A delayed welcome suppresses a simultaneous reminder. A batch handles 100 events. Monitor counts and retry failed jobs within 24 hours. Inspect provider status before retrying older uncertain deliveries. Confirm the provider suppression list and contact erasure procedure before release. No scheduler or account was provisioned.
