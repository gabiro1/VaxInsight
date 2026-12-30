"""Trace routes and database work without recording URLs, SQL, or submitted data."""
import logging
from contextvars import ContextVar
from time import perf_counter

from sqlalchemy import event

logger = logging.getLogger(__name__)
_metrics = ContextVar("request_metrics", default=None)


def configure(engine, endpoint):
    tracer = None
    if endpoint:
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        from opentelemetry.sdk.resources import Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor

        provider = TracerProvider(resource=Resource.create({"service.name": "vaxinsight-api"}))
        provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint=endpoint, timeout=3)))
        tracer = provider.get_tracer("vaxinfo.http")

    @event.listens_for(engine, "before_cursor_execute")
    def before(conn, cursor, statement, params, context, many):
        if _metrics.get() is not None:
            context.started_at_perf = perf_counter()

    @event.listens_for(engine, "after_cursor_execute")
    def after(conn, cursor, statement, params, context, many):
        metrics = _metrics.get()
        if metrics is None:
            return
        duration = (perf_counter() - context.started_at_perf) * 1000
        metrics["db.calls"] += 1
        metrics["db.total_ms"] += duration
        metrics["db.max_ms"] = max(metrics["db.max_ms"], duration)
        if tracer and duration >= 100:
            operation = statement.lstrip().split(None, 1)[0].upper() if statement.strip() else ""
            if operation not in {"SELECT", "UPDATE", "DELETE", "INSERT"}:
                operation = "OTHER"
            from opentelemetry import trace
            trace.get_current_span().add_event("slow query", {"operation": operation, "duration_ms": duration})

    return tracer


async def trace_request(request, call_next, tracer):
    metrics = {"db.calls": 0, "db.total_ms": 0.0, "db.max_ms": 0.0}
    token = _metrics.set(metrics)
    started = perf_counter()
    status = 500
    try:
        if tracer:
            from opentelemetry.trace import SpanKind
            with tracer.start_as_current_span("HTTP", kind=SpanKind.SERVER,
                                              record_exception=False, set_status_on_exception=False) as span:
                try:
                    response = await call_next(request)
                    status = response.status_code
                    return response
                finally:
                    route = getattr(request.scope.get("route"), "path", "unmatched")
                    span.update_name(f"{request.method} {route}")
                    span.set_attributes({**metrics, "http.route": route, "http.response.status_code": status})
                    if status >= 500:
                        from opentelemetry.trace import StatusCode
                        span.set_status(StatusCode.ERROR)
        return await call_next(request)
    finally:
        _metrics.reset(token)
        elapsed = (perf_counter() - started) * 1000
        if elapsed >= 500 or metrics["db.max_ms"] >= 100:
            logger.warning("Slow request %.1fms queries=%d db_ms=%.1f max_db_ms=%.1f",
                           elapsed, metrics["db.calls"], metrics["db.total_ms"], metrics["db.max_ms"])
