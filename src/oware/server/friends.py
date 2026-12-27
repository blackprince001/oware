"""Routes for playing a friend and for watching."""

import secrets

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from pydantic import TypeAdapter, ValidationError

from oware.server.identity import CLIENT_COOKIE, hash_client
from oware.server.protocol import (
  ErrorMessage,
  RoomClaim,
  RoomGone,
  RoomJoin,
  RoomMessage,
  RoomMove,
  RoomPublic,
  RoomRematch,
  RoomResign,
  Side,
)
from oware.server.rooms import Room, Rooms, RoomsFull, other
from oware.server.telemetry import FRIEND, Telemetry

router = APIRouter()
parse_message = TypeAdapter(RoomMessage).validate_python


@router.post("/rooms")
async def open_room(request: Request) -> dict[str, str]:
  rooms: Rooms = request.app.state.rooms
  try:
    return {"code": rooms.open_for_friends().code}
  except RoomsFull:
    raise HTTPException(503, "Too many games are open right now.") from None


@router.get("/rooms")
async def rooms_to_watch(request: Request):
  rooms: Rooms = request.app.state.rooms
  return {"items": [room.snapshot(None) for room in rooms.to_watch()[:24]]}


@router.websocket("/room/{code}")
async def join_room(ws: WebSocket, code: str) -> None:
  await ws.accept()
  rooms: Rooms = ws.app.state.rooms
  telemetry: Telemetry = ws.app.state.telemetry
  room = rooms.get(code)
  if room is None:
    await ws.send_json(RoomGone().model_dump())
    await ws.close()
    return

  try:
    while True:
      raw = await ws.receive_json()
      try:
        message = parse_message(raw)
      except ValidationError as e:
        await ws.send_json(
          ErrorMessage(code="bad_payload", message=str(e)).model_dump()
        )
        continue
      if ws not in room.sockets:
        changed = isinstance(message, RoomJoin)
        if changed:
          _join(ws, room, message, telemetry)
      else:
        # Sides swap for a rematch, so look this up each time.
        seat = room.sockets[ws]
        changed = seat is not None and _act(room, seat, message, telemetry)
      if changed:
        await room.tell_everyone()
  except WebSocketDisconnect:
    return
  finally:
    room.leave(ws)
    rooms.say(room.tell_everyone())


def _join(ws: WebSocket, room: Room, message: RoomJoin, telemetry: Telemetry) -> None:
  seat = None
  if room.kind == "friend":
    client = hash_client(ws.cookies.get(CLIENT_COOKIE))
    seat = room.seat_of(message.key) if message.watch else room.sit(message.key, client)
  room.enter(ws, seat)
  if room.kind == "friend" and room.game_id is None and len(room.keys) == 2:
    _start(room, telemetry)


def _act(room: Room, seat: Side, message: RoomMessage, telemetry: Telemetry) -> bool:
  """Do what a seated player asked. Returns whether anything changed."""
  match message:
    case RoomMove(pit=pit):
      if not room.play(seat, pit):
        return False
      telemetry.record_move(
        game_id=room.game_id,
        ply=room.state.ply - 1,
        side=seat,
        actor="human",
        action=pit,
        captured=room.last_move.captured,
        state_after=room.state,
        thought_ms=None,
        agent_extras=None,
      )
      if room.winner:
        _record_end(room, telemetry)
    case RoomResign():
      if not room.running:
        return False
      room.finish(other(seat), "resign")
      _record_end(room, telemetry)
    case RoomClaim():
      if not room.claim(seat):
        return False
      _record_end(room, telemetry)
    case RoomRematch():
      if room.winner is None:
        return False
      room.rematch.add(seat)
      if len(room.rematch) == 2:
        room.swap_sides()
        _start(room, telemetry)
    case RoomPublic(public=public):
      room.public = public
    case _:
      return False
  return True


def _start(room: Room, telemetry: Telemetry) -> None:
  room.start(f"g_{secrets.token_urlsafe(9)}")
  telemetry.record_game_start(
    game_id=room.game_id,
    agent_id=FRIEND,
    opponent_kind=FRIEND,
    human_plays=None,
    client_id_hash=room.clients["south"],
    opponent_id_hash=room.clients["north"],
    seed=None,
    initial_state=room.state,
  )


def _record_end(room: Room, telemetry: Telemetry) -> None:
  telemetry.record_game_end(
    game_id=room.game_id,
    winner=room.winner,
    end_reason=room.reason,
    final_stores=room.state.stores,
    total_plies=room.state.ply,
    listed=room.public,
  )
