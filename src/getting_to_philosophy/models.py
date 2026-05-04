from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum


class TraceStatus(StrEnum):
    REACHED = "reached"
    LOOP = "loop"
    DEAD_END = "dead_end"
    MAX_DEPTH = "max_depth"


@dataclass(frozen=True)
class TraceResult:
    path: list[str]
    status: TraceStatus

    @property
    def steps(self) -> int:
        return max(0, len(self.path) - 1)
