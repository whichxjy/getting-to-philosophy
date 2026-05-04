from __future__ import annotations

import json
import ssl
import time
from dataclasses import dataclass
from urllib.parse import urlencode
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import certifi


class WikipediaApiError(RuntimeError):
    pass


@dataclass(frozen=True)
class WikipediaPage:
    title: str
    html: str


class WikipediaClient:
    def __init__(
        self,
        language: str = "en",
        timeout: float = 20.0,
        delay: float = 0.5,
        max_retries: int = 3,
    ) -> None:
        self.language = language
        self.timeout = timeout
        self.delay = delay
        self.max_retries = max_retries
        self.endpoint = f"https://{language}.wikipedia.org/w/api.php"
        self.ssl_context = ssl.create_default_context(cafile=certifi.where())

    def fetch_page(self, title: str) -> WikipediaPage:
        params = {
            "action": "parse",
            "format": "json",
            "formatversion": "2",
            "page": title,
            "prop": "text",
            "redirects": "1",
        }
        url = f"{self.endpoint}?{urlencode(params)}"
        request = Request(
            url,
            headers={
                "User-Agent": (
                    "getting-to-philosophy/0.1 "
                    "(https://github.com/whichxjy/getting-to-philosophy)"
                )
            },
        )

        payload = self._request_json(request, title)

        if "error" in payload:
            message = payload["error"].get("info", "unknown Wikipedia API error")
            raise WikipediaApiError(message)

        parsed = payload.get("parse")
        if not parsed:
            raise WikipediaApiError(f"missing parse payload for {title!r}")

        return WikipediaPage(title=parsed["title"], html=parsed["text"])

    def _request_json(self, request: Request, title: str) -> dict:
        last_error: HTTPError | TimeoutError | URLError | None = None

        for attempt in range(self.max_retries + 1):
            if attempt > 0 or self.delay > 0:
                time.sleep(self.delay)

            try:
                with urlopen(
                    request,
                    timeout=self.timeout,
                    context=self.ssl_context,
                ) as response:
                    return json.loads(response.read().decode("utf-8"))
            except HTTPError as error:
                last_error = error
                if error.code != 429 or attempt >= self.max_retries:
                    break
                retry_after = error.headers.get("Retry-After")
                if retry_after and retry_after.isdecimal():
                    time.sleep(float(retry_after))
            except URLError as error:
                last_error = error
                if attempt >= self.max_retries:
                    break
            except TimeoutError as error:
                last_error = error
                if attempt >= self.max_retries:
                    break

        if isinstance(last_error, HTTPError):
            raise WikipediaApiError(
                f"failed to fetch {title!r}: HTTP {last_error.code} {last_error.reason}"
            ) from last_error
        if isinstance(last_error, URLError):
            raise WikipediaApiError(
                f"failed to fetch {title!r}: {last_error.reason}"
            ) from last_error
        if isinstance(last_error, TimeoutError):
            raise WikipediaApiError(
                f"failed to fetch {title!r}: request timed out"
            ) from last_error
        raise WikipediaApiError(f"failed to fetch {title!r}")
