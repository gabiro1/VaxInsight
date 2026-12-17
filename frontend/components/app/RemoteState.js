"use client";

import { AlertTriangle, LoaderCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { getApiErrorMessage } from "../../lib/api";

export function useRemoteData(loader, dependencies = [], enabled = true) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    if (!enabled) {
      setState({ data: null, loading: false, error: null });
      return () => {
        active = false;
      };
    }

    setState((current) => ({ ...current, loading: true, error: null }));
    Promise.resolve()
      .then(loader)
      .then((data) => {
        if (active) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (active) setState({ data: null, loading: false, error });
      });

    return () => {
      active = false;
    };
    // The loader is intentionally supplied by the screen; dependencies define its request identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reloadKey, ...dependencies]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { ...state, reload };
}

export function LoadingState({ label = "Loading VaxInfo" }) {
  return (
    <div className="remoteState" role="status">
      <LoaderCircle className="spin" size={23} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="remoteState errorState" role="alert">
      <AlertTriangle size={23} aria-hidden="true" />
      <div>
        <strong>We could not load this view.</strong>
        <p>{getApiErrorMessage(error)}</p>
        {onRetry ? (
          <button className="secondaryButton" type="button" onClick={onRetry}>
            Try again <RefreshCw size={15} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
