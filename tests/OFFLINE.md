# Offline backend tests on Windows

For the synthetic Android role journeys, candidate identity, prerequisites and disposable API lab, see [Android and PostgreSQL acceptance](../docs/mobile/android-postgres-acceptance.md).

From the checkout root, use the project Python environment. The database run requires existing PostgreSQL binaries on PATH and permission to start a temporary user process and bind a loopback port.

```powershell
.\.venv\Scripts\python.exe -IB tests\offline_guards.py
.\.venv\Scripts\python.exe -IB tests\offline_backend.py --target disposable
```

The runner initializes a fresh password-protected temporary cluster, runs migrations, executes the database isolation, analysis integration and private fact-check concurrency tests and stops the cluster. It supplies synthetic settings and points analysis artifact paths at generated test-only model, summary, and CSV fixtures in that directory. These fixtures exercise API and SHAP behavior with synthetic inputs. The database isolation cases use only the new cluster. The ordinary pytest entry point retains its existing configuration.