"""Run the focused backend suite against a new disposable PostgreSQL cluster."""
import argparse
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
TESTS = ("tests/test_database_isolation.py", "tests/test_analysis_integration.py", "tests/test_fact_check_concurrency.py")
ARTIFACTS = ("MODEL", "PHASE2_DATASET", "PHASE2_SUMMARY", "PHASE3_SUMMARY",
             "PHASE4_GLOBAL", "PHASE4_SUMMARY")


def validate_target(marker, host, port, database, role):
    import re
    if (marker != "disposable" or host != "127.0.0.1" or not 1024 <= port <= 65535
            or not re.fullmatch(r"offline_test_[0-9a-f]{32}", database)
            or role != database):
        raise ValueError("Expected an explicitly marked disposable loopback target")


def isolated_environment(port, database, password, directory):
    env = {key: os.environ[key] for key in ("SystemRoot", "WINDIR", "TEMP", "TMP", "PATH")
           if key in os.environ}
    env.update(APP_ENV="test", DB_HOST="127.0.0.1", DB_PORT=str(port), DB_NAME=database,
               DB_USER=database, DB_PASSWORD=password, SECRET_KEY=secrets.token_hex(32),
               DB_SSL_MODE="disable", VaxInfo_TEST_DB_NAME=database,
               VaxInfo_DEVELOPMENT_DB_NAME="unused", PYTEST_DISABLE_PLUGIN_AUTOLOAD="1",
               LLM_ENABLED="false", EXPO_PUSH_ENABLED="false", PGPASSFILE=os.devnull,
               PGSYSCONFDIR=str(directory), PGSERVICEFILE=os.devnull)
    for artifact in ARTIFACTS:
        env[f"ANALYSIS_{artifact}_PATH"] = str(directory / f"synthetic_{artifact}")
    return env


def synthetic_artifacts():
    import json
    import joblib
    import pandas as pd
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.multiclass import OneVsRestClassifier
    from sklearn.pipeline import Pipeline
    from app.services.analysis import LABEL_COLUMNS

    # The existing metadata contract asserts 9,921 rows and phase3-v1.
    rows = 9921
    data = pd.DataFrame({"text_clean": [f"synthetic review example {i}" for i in range(rows)],
                         "split": "train"})
    for i, label in enumerate(LABEL_COLUMNS):
        data[label] = (data.index + i) % 2
    def path(key):
        return Path(os.environ[f"ANALYSIS_{key}_PATH"])
    data.to_csv(path("PHASE2_DATASET"), index=False)
    model = Pipeline([("text_preprocessor", TfidfVectorizer()),
                      ("classifier", OneVsRestClassifier(LogisticRegression()))])
    model.fit(data.text_clean[:32], data[list(LABEL_COLUMNS)][:32])
    joblib.dump(model, path("MODEL"))
    summaries = {
        "PHASE2_SUMMARY": {"rows": {"kept": len(data)}, "split": {"counts": {"train": rows}}},
        "PHASE3_SUMMARY": {"model_version": "phase3-v1", "selection": {"selected_model": "synthetic"}},
        "PHASE4_GLOBAL": {"model_version": "phase3-v1", "feature_count": len(model[0].vocabulary_),
                          "population": {"rows_explained": 1, "background_rows": 2}},
        "PHASE4_SUMMARY": {"limitations": ["Synthetic offline test fixture"]},
    }
    for key, summary in summaries.items():
        path(key).write_text(json.dumps(summary), encoding="utf-8")


LAB_ROLES = {"owner": "community_member", "peer": "community_member", "manager": "administrator",
             "chw": "chw", "expert": "reviewer", "second-expert": "reviewer"}


def seed_lab_accounts(db):
    from datetime import UTC, datetime
    from app.core.security import hash_password
    from app.models.user import User

    # Fixed synthetic login is confined to the freshly provisioned, loopback-only lab.
    password_hash = hash_password("Synthetic-Lab42!")
    for name, role in LAB_ROLES.items():
        db.add(User(email=f"{name}@example.org", full_name=f"Lab {name}", role=role,
                    hashed_password=password_hash, status="active", is_active=True,
                    email_verified_at=datetime.now(UTC)))
    db.commit()


def serve_device_lab():
    import asyncio
    import uvicorn
    from app.database.database import SessionLocal
    from app.main import app

    with SessionLocal() as db:
        seed_lab_accounts(db)
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 8765))
        listener.listen()
        listener.setblocking(False)
        server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8765, access_log=False))
        asyncio.run(server.serve(sockets=[listener]))
    return 0 if server.started else 1


def run_tests(*, device_lab=False):
    from alembic import command
    from alembic.config import Config
    from pydantic_settings import DotEnvSettingsSource
    import pytest

    def offline_guard(event, args):
        # Windows asyncio wakes its event loop through a local socketpair.
        if (event == "socket.connect" and args[1][0] in {"127.0.0.1", "::1"}
                and sys._getframe(1).f_code is getattr(socket.socketpair, "__code__", None)):
            return
        if event in {"socket.connect", "socket.getaddrinfo", "socket.sendto"}:
            raise RuntimeError("Outbound Python networking is disabled in offline tests")
        if event == "open" and isinstance(args[0], (str, bytes)):
            if Path(os.fsdecode(args[0])).name.casefold() == ".env":
                raise RuntimeError("Application dotenv access blocked")

    sys.addaudithook(offline_guard)
    sys.path.insert(0, str(ROOT / "backend"))
    os.chdir(ROOT)
    with patch.object(DotEnvSettingsSource, "_read_env_files", return_value={}):
        command.upgrade(Config(str(ROOT / "alembic.ini")), "head")
        synthetic_artifacts()
        if device_lab:
            return serve_device_lab()
        return pytest.main(["--noconftest", "-p", "no:cacheprovider", "-q", "-rs", *TESTS])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", required=True, choices=["disposable"])
    parser.add_argument("--device-lab", action="store_true",
                        help="Serve a fresh synthetic acceptance lab on 127.0.0.1:8765 until interrupted")
    options = parser.parse_args(argv)
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    database = "offline_test_" + secrets.token_hex(16)
    validate_target(options.target, "127.0.0.1", port, database, database)
    initdb = shutil.which("initdb")
    if not initdb:
        parser.error("PostgreSQL command-line tools must be installed")
    bin_dir = Path(initdb).parent
    password = secrets.token_hex(32)
    with tempfile.TemporaryDirectory(prefix="vax-offline-") as temp:
        directory = Path(temp)
        cluster = directory / "pgdata"
        password_file = directory / "bootstrap-password"
        password_file.write_text(password + "\n", encoding="ascii")
        env = isolated_environment(port, database, password, directory)
        def pg(program, *args):
            subprocess.run([str(bin_dir / program), *map(str, args)], env=env, check=True)
        pg("initdb", "-D", cluster, "-U", database, "-A", "scram-sha-256",
           "--pwfile", password_file, "--no-locale", "-E", "UTF8")
        password_file.unlink()
        pg("pg_ctl", "-D", cluster, "-l", directory / "server.log", "-o",
           f"-h 127.0.0.1 -p {port}", "-w", "start")
        try:
            env["PGPASSWORD"] = password
            pg("createdb", "-h", "127.0.0.1", "-p", port, "-U", database,
               "--maintenance-db=postgres", database)
            del env["PGPASSWORD"]
            with patch.dict(os.environ, env, clear=True):
                return run_tests(device_lab=options.device_lab)
        finally:
            pg("pg_ctl", "-D", cluster, "-m", "fast", "-w", "stop")


if __name__ == "__main__":
    sys.exit(main())