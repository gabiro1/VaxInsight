from test_supervisor_workflow import supervisor_api_context  # noqa: F401


def test_count_consent(supervisor_api_context):
    client, act, _, _, _, admin = supervisor_api_context
    url = "/api/v1/metrics/events"
    assert client.get(url).status_code == 403
    act(admin)
    assert client.post(url, json={"consent": True, "event": "app_opened", "content": "test"}).status_code == 422
    assert client.post(url, json={"consent": True, "event": "unknown"}).status_code == 422
    for consent in [False, True]:
        assert client.post(url, json={"consent": consent, "event": "app_opened"}).status_code == 204
    assert client.get(url).json() == {"app_opened": 1}
