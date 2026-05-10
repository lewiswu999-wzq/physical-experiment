"""FastAPI WebSocket backend for Michelson AI Lab.

The current implementation streams physically consistent simulated Michelson
interferometer measurements. Replace `MichelsonSimulator.next_sample()` with an
OpenCV camera acquisition and fringe-recognition pipeline when real hardware is
available.
"""

from __future__ import annotations

import asyncio
import json
import math
import random
import time
from dataclasses import dataclass, field
from typing import Literal

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

WAVELENGTH_NM = 632.8
PUSH_INTERVAL_SECONDS = 0.2

RecognitionStatus = Literal["Stable", "Tracking", "Counting"]
ExposureStatus = Literal["Normal", "Low", "High"]

app = FastAPI(title="Michelson AI Lab Backend", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@dataclass
class MichelsonSimulator:
    """Small, replaceable data source for the Michelson experiment stream."""

    wavelength_nm: float = WAVELENGTH_NM
    start_time: float = field(default_factory=time.time)
    fringe_count: int = 0
    last_count: int = 0

    def reset(self) -> None:
        self.start_time = time.time()
        self.fringe_count = 0
        self.last_count = 0

    def next_sample(self) -> dict[str, float | int | str]:
        elapsed = time.time() - self.start_time
        phase = elapsed * 2.0 * math.pi

        # Count rises gradually with small realistic jitter, approximately every
        # bright/dark cycle. It never decreases in this measurement mode.
        count_candidate = int(elapsed * 1.35 + max(0.0, math.sin(phase * 0.18)) * 1.2)
        self.fringe_count = max(self.fringe_count, count_candidate)
        counted_this_frame = self.fringe_count > self.last_count
        self.last_count = self.fringe_count

        intensity = 0.52 + 0.33 * math.sin(phase) + 0.07 * math.sin(phase * 2.3)
        intensity = max(0.05, min(0.98, intensity + random.uniform(-0.015, 0.015)))
        displacement_um = self.fringe_count * self.wavelength_nm / 2 / 1000

        if counted_this_frame:
            status: RecognitionStatus = "Counting"
        elif abs(math.cos(phase)) > 0.82:
            status = "Tracking"
        else:
            status = "Stable"

        return {
            "fringeCount": self.fringe_count,
            "wavelength": self.wavelength_nm,
            "displacement": round(displacement_um, 3),
            "fps": round(random.uniform(28.0, 31.0), 1),
            "confidence": round(random.uniform(0.90, 0.98), 3),
            "contrast": round(random.uniform(0.80, 0.92), 2),
            "centerOffset": round(random.uniform(1.2, 2.8), 1),
            "stability": round(random.uniform(90.0, 97.0)),
            "exposure": "Normal",
            "status": status,
            "intensity": round(intensity, 2),
            "timestamp": int(time.time() * 1000),
        }


@app.get("/")
async def health_check() -> dict[str, str]:
    return {"service": "Michelson AI Lab Backend", "status": "ok"}


@app.websocket("/ws/michelson")
async def michelson_stream(websocket: WebSocket) -> None:
    await websocket.accept()
    simulator = MichelsonSimulator()
    reset_event = asyncio.Event()

    async def receive_commands() -> None:
        try:
            while True:
                raw_message = await websocket.receive_text()
                try:
                    message = json.loads(raw_message)
                except json.JSONDecodeError:
                    continue
                if message.get("type") == "reset":
                    reset_event.set()
        except (WebSocketDisconnect, RuntimeError):
            pass

    receiver_task = asyncio.create_task(receive_commands())
    try:
        while True:
            if reset_event.is_set():
                simulator.reset()
                reset_event.clear()
            await websocket.send_json(simulator.next_sample())
            await asyncio.sleep(PUSH_INTERVAL_SECONDS)
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        receiver_task.cancel()
        try:
            await receiver_task
        except (asyncio.CancelledError, WebSocketDisconnect, RuntimeError):
            pass


if __name__ == "__main__":
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=False)
