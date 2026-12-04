"""An overloaded Gemini model (503) switches to the fallback model instead of failing."""
import asyncio

import pytest
from google.genai import errors

from app.services.llm.gemini_client import GeminiClient


class FakeModels:
    def __init__(self, fail_models):
        self.fail_models, self.calls = fail_models, []

    async def generate_content(self, model, contents, config):
        self.calls.append(model)
        if model in self.fail_models:
            raise errors.ServerError(503, {"error": {"code": 503, "message": "high demand", "status": "UNAVAILABLE"}}, None)
        return type("R", (), {"text": f"answer from {model}"})()


def make(fail_models):
    c = GeminiClient("key", "gemini-3.7-flash", fallback_models=["gemini-3.5-flash-lite", "gemini-3.6-flash"])
    fake = FakeModels(fail_models)
    c._client = type("C", (), {"aio": type("A", (), {"models": fake})()})()
    return c, fake


def test_overloaded_model_falls_back():
    c, fake = make({"gemini-3.7-flash"})
    assert asyncio.run(c.generate("q", "sys")) == "answer from gemini-3.5-flash-lite"
    assert fake.calls == ["gemini-3.7-flash", "gemini-3.5-flash-lite"]


def test_all_overloaded_raises_friendly_error():
    from app.core.exceptions import ExternalServiceError
    c, _ = make({"gemini-3.7-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"})
    with pytest.raises(ExternalServiceError):
        asyncio.run(c.generate("q", "sys"))
