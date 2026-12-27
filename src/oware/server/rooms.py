"""Games that more than one browser can see: two people playing, or anyone watching."""

import asyncio
import secrets
import time
from collections.abc import Coroutine
from dataclasses import dataclass, field

from fastapi import WebSocket

from oware.engine import NORTH, SOUTH, State, initial_state, legal_moves, step, terminal
from oware.server.protocol import (
  GameState,
  LastMove,
  RoomGone,
  RoomKind,
  RoomState,
  Side,
  Stores,
)

SIDES: tuple[Side, Side] = ("south", "north")  # South opens.
AWAY_SECONDS = 60  # How long someone can be gone before the other may claim the win.
IDLE_SECONDS = 300  # The same, for someone still here who won't move.
KEEP_SECONDS = 3600  # An empty room waits this long for its players to come back.
MAX_ROOMS = 500
SEND_SECONDS = 2


def side_name(side: int) -> Side:
  return SIDES[side]


def other(seat: Side) -> Side:
  return "north" if seat == "south" else "south"


def outcome(s: State) -> tuple[bool, str | None, str]:
  done, winner_id = terminal(s)
  if not done:
    return False, None, ""
  if winner_id == SOUTH:
    winner = "south"
  elif winner_id == NORTH:
    winner = "north"
  else:
    winner = "draw"
  if s.stores[0] >= 25 or s.stores[1] >= 25:
    reason = "majority"
  elif s.plies_since_capture >= 100:
    reason = "no_progress"
  else:
    reason = "must_feed"
  return True, winner, reason


def state_message(game_id: str, s: State, last_move: LastMove | None) -> GameState:
  return GameState(
    game_id=game_id,
    pits=list(s.pits),
    stores=Stores(south=s.stores[0], north=s.stores[1]),
    to_move=side_name(s.to_move),
    ply=s.ply,
    legal_moves=legal_moves(s),
    last_move=last_move,
  )


class RoomsFull(Exception):
  pass


@dataclass
class Room:
  code: str
  kind: RoomKind
  public: bool = False
  # The agent in each seat, or None for a person.
  agents: dict[Side, str | None] = field(default_factory=lambda: dict.fromkeys(SIDES))
  game_id: str | None = None
  state: State = field(default_factory=initial_state)
  last_move: LastMove | None = None
  winner: str | None = None
  reason: str | None = None
  # Each seat belongs to whoever holds its key, so a refresh doesn't lose it.
  keys: dict[Side, str] = field(default_factory=dict)
  clients: dict[Side, str | None] = field(default_factory=dict)
  sockets: dict[WebSocket, Side | None] = field(default_factory=dict)
  rematch: set[Side] = field(default_factory=set)
  turn_since: float = field(default_factory=time.monotonic)
  away_since: dict[Side, float] = field(default_factory=dict)
  empty_since: float | None = field(default_factory=time.monotonic)

  @property
  def running(self) -> bool:
    return self.game_id is not None and self.winner is None

  @property
  def watchers(self) -> int:
    return sum(seat is None for seat in self.sockets.values())

  def seat_of(self, key: str) -> Side | None:
    return next((seat for seat, held in self.keys.items() if held == key), None)

  def sit(self, key: str, client: str | None) -> Side | None:
    """The seat this key holds, or a free one, or None if the game is full."""
    if seat := self.seat_of(key):
      return seat
    seat = next((s for s in SIDES if s not in self.keys), None)
    if seat:
      self.keys[seat] = key
      self.clients[seat] = client
    return seat

  def enter(self, socket: WebSocket, seat: Side | None) -> None:
    self.sockets[socket] = seat
    self.empty_since = None
    if seat:
      self.away_since.pop(seat, None)

  def leave(self, socket: WebSocket) -> None:
    seat = self.sockets.pop(socket, None)
    if seat and seat not in self.sockets.values():
      self.away_since[seat] = time.monotonic()
    if not self.sockets:
      self.empty_since = time.monotonic()

  def start(self, game_id: str) -> None:
    self.game_id = game_id
    self.state = initial_state()
    self.last_move = None
    self.winner = None
    self.reason = None
    self.rematch.clear()
    self.turn_since = time.monotonic()

  def finish(self, winner: str, reason: str) -> None:
    self.winner = winner
    self.reason = reason

  def swap_sides(self) -> None:
    """Opening is an edge, so it changes hands for a rematch."""
    self.keys = {other(seat): key for seat, key in self.keys.items()}
    self.clients = {other(seat): client for seat, client in self.clients.items()}
    self.away_since = {other(seat): since for seat, since in self.away_since.items()}
    self.sockets = {s: seat and other(seat) for s, seat in self.sockets.items()}

  def play(self, seat: Side, pit: int) -> bool:
    if not self.running or side_name(self.state.to_move) != seat:
      return False
    if pit not in legal_moves(self.state):
      return False
    self.state, captured = step(self.state, pit)
    self.last_move = LastMove(by=seat, pit=pit, captured=captured)
    self.turn_since = time.monotonic()
    done, winner, reason = outcome(self.state)
    if done:
      self.finish(winner, reason)
    return True

  def claim_wait(self, seat: Side) -> float | None:
    """Seconds until `seat` may claim the win, or None if the other player is keeping up."""
    if not self.running:
      return None
    them, now = other(seat), time.monotonic()
    waits = []
    if them in self.away_since:
      waits.append(self.away_since[them] + AWAY_SECONDS - now)
    if side_name(self.state.to_move) == them:
      waits.append(self.turn_since + IDLE_SECONDS - now)
    return max(0.0, min(waits)) if waits else None

  def claim(self, seat: Side) -> bool:
    if self.claim_wait(seat) != 0:
      return False
    self.finish(seat, "claimed")
    return True

  def snapshot(self, seat: Side | None) -> RoomState:
    wait = self.claim_wait(seat) if seat else None
    return RoomState(
      code=self.code,
      kind=self.kind,
      public=self.public,
      agents=self.agents,
      you=seat,
      state=state_message(self.game_id, self.state, self.last_move)
      if self.game_id
      else None,
      here={s: s in self.keys and s not in self.away_since for s in SIDES},
      watchers=self.watchers,
      winner=self.winner,
      reason=self.reason,
      claim_ms=None if wait is None else round(wait * 1000),
      rematch=sorted(self.rematch),
    )

  async def tell_everyone(self) -> None:
    async def tell(socket: WebSocket, seat: Side | None) -> None:
      try:
        await asyncio.wait_for(
          socket.send_json(self.snapshot(seat).model_dump()), SEND_SECONDS
        )
      except Exception:
        # Gone or stuck. Its own handler notices the disconnect and tidies up.
        self.leave(socket)

    await asyncio.gather(*(tell(s, seat) for s, seat in list(self.sockets.items())))

  async def send_everyone_home(self) -> None:
    for socket in list(self.sockets):
      try:
        await asyncio.wait_for(socket.send_json(RoomGone().model_dump()), SEND_SECONDS)
        await socket.close()
      except Exception:
        self.leave(socket)


class Rooms:
  def __init__(self) -> None:
    self._rooms: dict[str, Room] = {}
    self._farewells: set[asyncio.Task] = set()

  def get(self, code: str) -> Room | None:
    return self._rooms.get(code)

  def open_for_agents(self) -> Room:
    """A window onto the games one connection plays against or between agents."""
    return self._add(Room(secrets.token_urlsafe(8), "human", public=True))

  def open_for_friends(self) -> Room:
    self._make_space()
    return self._add(Room(secrets.token_urlsafe(8), "friend"))

  def close(self, room: Room) -> None:
    self._rooms.pop(room.code, None)

  def to_watch(self) -> list[Room]:
    """Public games under way, the most watched first."""
    live = [r for r in self._rooms.values() if r.public and r.running and r.state.ply]
    return sorted(live, key=lambda r: (-r.watchers, -r.state.ply))

  def say(self, farewell: Coroutine) -> None:
    """Send news of a departure. The leaver's own handler may be cancelled before it's sent."""
    task = asyncio.create_task(farewell)
    self._farewells.add(task)
    task.add_done_callback(self._farewells.discard)

  def _add(self, room: Room) -> Room:
    self._rooms[room.code] = room
    return room

  def _make_space(self) -> None:
    now = time.monotonic()
    friends = [r for r in self._rooms.values() if r.kind == "friend"]
    empty = sorted(
      (r for r in friends if r.empty_since is not None), key=lambda r: r.empty_since
    )
    room_count = len(friends)
    for room in empty:
      if room_count >= MAX_ROOMS or now - room.empty_since > KEEP_SECONDS:
        self.close(room)
        room_count -= 1
    if room_count >= MAX_ROOMS:
      raise RoomsFull
