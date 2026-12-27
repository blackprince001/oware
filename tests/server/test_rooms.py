import contextlib
import random
import sqlite3
import time

import pytest
from fastapi.testclient import TestClient

from oware.server import app as app_module
from oware.server import rooms
from oware.server.identity import CLIENT_COOKIE
from oware.server.rooms import Rooms, RoomsFull

ANA, BEN, CAM = "ana-" + "a" * 20, "ben-" + "b" * 20, "cam-" + "c" * 20


@contextlib.contextmanager
def server(db):
  with pytest.MonkeyPatch.context() as patch:
    patch.setattr(app_module, "DB_PATH", db)
    with TestClient(app_module.create_app()) as client:
      yield client


@pytest.fixture
def client(tmp_path):
  with server(tmp_path / "games.db") as client:
    yield client


@contextlib.contextmanager
def friends(client, cookies=(None, None)):
  """Two people seated in a new game: the code, both sockets, and the opening."""
  code = client.post("/rooms").json()["code"]
  headers = [{"cookie": f"{CLIENT_COOKIE}={c}"} if c else {} for c in cookies]
  with (
    client.websocket_connect(f"/room/{code}", headers=headers[0]) as ana,
    client.websocket_connect(f"/room/{code}", headers=headers[1]) as ben,
  ):
    join(ana, ANA)
    join(ben, BEN)
    yield code, ana, ben, ana.receive_json()


def join(socket, key, watch=False):
  socket.send_json({"type": "join", "key": key, "watch": watch})
  return socket.receive_json()


def move(socket, shot):
  socket.send_json({"type": "move", "pit": random.choice(shot["state"]["legal_moves"])})


def finish(south, north, shot):
  while shot["winner"] is None:
    move(south if shot["state"]["to_move"] == "south" else north, shot)
    shot = south.receive_json()
    assert north.receive_json()["state"] == shot["state"]
  return shot


def test_two_people_play_a_whole_game_and_a_rematch_swaps_who_starts(client):
  code = client.post("/rooms").json()["code"]
  room = f"/room/{code}"
  with client.websocket_connect(room) as ana, client.websocket_connect(room) as ben:
    waiting = join(ana, ANA)
    assert (waiting["you"], waiting["state"]) == ("south", None)
    assert waiting["here"] == {"south": True, "north": False}
    assert join(ben, BEN)["you"] == "north"
    started = ana.receive_json()
    assert started["state"]["to_move"] == "south"

    end = finish(ana, ben, started)
    assert end["reason"] in ("majority", "must_feed", "no_progress")

    ana.send_json({"type": "rematch"})
    assert ana.receive_json()["rematch"] == ["south"]
    ben.receive_json()
    ben.send_json({"type": "rematch"})
    for_ana, for_ben = ana.receive_json(), ben.receive_json()
    assert (for_ana["you"], for_ben["you"]) == ("north", "south")
    assert for_ana["state"]["game_id"] != started["state"]["game_id"]
    move(ben, for_ben)
    assert ben.receive_json()["state"]["to_move"] == "north"


def test_out_of_turn_and_illegal_moves_change_nothing(client):
  with friends(client) as (_, ana, ben, shot):
    ben.send_json({"type": "move", "pit": 0})
    ana.send_json({"type": "claim"})
    ana.send_json({"type": "rematch"})
    for bad in ({"type": "move", "pit": 6}, {"type": "move"}, {"type": "dance"}, []):
      ana.send_json(bad)
      assert ana.receive_json()["code"] == "bad_payload"
    move(ana, shot)
    # The first thing the friend hears is the one good move.
    assert ben.receive_json()["state"]["ply"] == 1


def test_an_empty_pit_cannot_be_played(client):
  with friends(client) as (_, ana, ben, _shot):
    # Neither move puts a seed back in Ana's first pit.
    ana.send_json({"type": "move", "pit": 0})
    ben.receive_json()
    ben.send_json({"type": "move", "pit": 0})
    ana.receive_json(), ana.receive_json()
    ana.send_json({"type": "move", "pit": 0})
    ana.send_json({"type": "move", "pit": 1})
    shot = ana.receive_json()
    assert (shot["state"]["ply"], shot["state"]["last_move"]["pit"]) == (3, 1)


def test_a_third_person_watches_and_cannot_play(client):
  with friends(client) as (code, ana, ben, shot):
    with client.websocket_connect(f"/room/{code}") as cam:
      seen = join(cam, CAM)
      assert (seen["you"], seen["watchers"]) == (None, 1)
      move(cam, shot)
      cam.send_json({"type": "public", "public": True})
      cam.send_json({"type": "resign"})
      ana.receive_json()
      move(ana, shot)
      seen = cam.receive_json()
      assert (seen["state"]["ply"], seen["public"], seen["winner"]) == (1, False, None)


def test_a_refresh_gets_the_same_seat_back(client):
  code = client.post("/rooms").json()["code"]
  room = f"/room/{code}"
  with client.websocket_connect(room) as ana:
    join(ana, ANA)
    with client.websocket_connect(room) as ben:
      join(ben, BEN)
      ana.receive_json()
    gone = ana.receive_json()
    assert gone["here"] == {"south": True, "north": False}
    assert 0 < gone["claim_ms"] <= 60_000
    with client.websocket_connect(room) as ben:
      back = join(ben, BEN)
      assert (back["you"], back["here"]["north"]) == ("north", True)


def test_watching_from_the_list_never_takes_a_free_seat(client):
  code = client.post("/rooms").json()["code"]
  with client.websocket_connect(f"/room/{code}") as cam:
    seen = join(cam, CAM, watch=True)
  assert (seen["you"], seen["here"]) == (None, {"south": False, "north": False})


def test_resigning_gives_the_other_player_the_win(client):
  with friends(client) as (_, ana, ben, _shot):
    ana.send_json({"type": "resign"})
    end = ben.receive_json()
    assert (end["winner"], end["reason"]) == ("north", "resign")


def test_only_public_games_are_listed(client):
  with friends(client) as (code, ana, _, shot):
    move(ana, shot)
    ana.receive_json()
    assert client.get("/rooms").json()["items"] == []
    ana.send_json({"type": "public", "public": True})
    ana.receive_json()
    listed = client.get("/rooms").json()["items"]
    assert [(r["code"], r["kind"], r["you"]) for r in listed] == [
      (code, "friend", None)
    ]


def test_a_game_against_an_agent_can_be_watched_until_the_player_leaves(client):
  with client.websocket_connect("/play") as player:
    player.send_json({"type": "new_game", "agent_id": "random", "seed": 0})
    game_id = player.receive_json()["game_id"]
    player.send_json({"type": "move", "game_id": game_id, "pit": 0})
    while player.receive_json()["type"] != "agent_move":
      pass
    [listed] = client.get("/rooms").json()["items"]
    assert (listed["kind"], listed["agents"]["south"]) == ("human", None)
    assert listed["agents"]["north"]
    with client.websocket_connect(f"/room/{listed['code']}") as cam:
      assert join(cam, CAM)["you"] is None
      player.send_json({"type": "resign", "game_id": game_id})
      seen = cam.receive_json()
      while seen["winner"] is None:
        seen = cam.receive_json()
      assert (seen["winner"], seen["reason"]) == ("north", "resign")
      player.close()
      while seen["type"] != "gone":
        seen = cam.receive_json()
  assert client.get("/rooms").json()["items"] == []


def test_a_match_between_agents_can_be_watched_to_the_end(client):
  with client.websocket_connect("/play") as host:
    host.send_json(
      {
        "type": "new_match",
        "south_agent_id": "random",
        "north_agent_id": "random",
        "seed": 3,
        "step_delay_ms": 20,
      }
    )
    while host.receive_json()["type"] != "agent_move":
      pass
    [listed] = client.get("/rooms").json()["items"]
    assert listed["kind"] == "match"
    assert None not in listed["agents"].values()
    with client.websocket_connect(f"/room/{listed['code']}") as cam:
      seen = join(cam, CAM)
      while seen["winner"] is None:
        seen = cam.receive_json()
    message = host.receive_json()
    while message["type"] != "game_over":
      message = host.receive_json()
    assert seen["winner"] == message["winner"]
    assert seen["state"]["stores"] == message["final_stores"]


def test_an_unknown_room_says_so(client):
  with client.websocket_connect("/room/nope") as socket:
    assert socket.receive_json() == {"type": "gone"}


def test_history_shows_a_friend_game_from_each_side_and_stats_leave_it_out(tmp_path):
  db = tmp_path / "games.db"
  with server(db) as client, friends(client, ("ana", "ben")) as (_, ana, ben, shot):
    end = finish(ana, ben, shot)
  with server(db) as client:

    def ask(path, who):
      return client.get(path, headers={"cookie": f"{CLIENT_COOKIE}={who}"}).json()

    mine = {
      who: ask("/games?kind=friend", who)["items"] for who in ("ana", "ben", "cam")
    }
    assert [g["viewer"] for g in mine["ana"] + mine["ben"]] == ["south", "north"]
    assert mine["cam"] == []
    replay = ask(f"/games/{end['state']['game_id']}?scope=all", "ben")
    assert (replay["viewer"], len(replay["moves"])) == ("north", end["state"]["ply"])
    for kind in ("human", "match"):
      assert ask(f"/games?scope=all&kind={kind}", "ana")["total"] == 0
    assert ask("/stats?scope=all&kind=all", "ana")["totals"]["games"] == 0


@pytest.mark.parametrize("public", [False, True])
def test_everyones_history_only_has_friend_games_that_were_listed(tmp_path, public):
  db = tmp_path / "games.db"
  with server(db) as client, friends(client) as (_, ana, ben, _shot):
    ana.send_json({"type": "public", "public": public})
    ben.receive_json()
    ana.send_json({"type": "resign"})
    ben.receive_json()
  with server(db) as client:
    everyone = client.get("/games?scope=all&kind=all").json()
  assert everyone["total"] == len(everyone["items"]) == int(public)


def test_an_old_database_gains_the_new_columns_and_keeps_its_games(tmp_path):
  db = tmp_path / "games.db"
  with server(db) as client, friends(client) as (_, ana, ben, _shot):
    ana.send_json({"type": "resign"})
    ben.receive_json()
  with contextlib.closing(sqlite3.connect(db)) as conn:
    conn.execute("ALTER TABLE games DROP COLUMN opponent_id_hash")
    conn.execute("ALTER TABLE games DROP COLUMN listed")
    conn.execute("UPDATE games SET opponent_kind = 'human', agent_id = 'random'")
    conn.commit()
  with server(db) as client:
    assert client.get("/games?scope=all").json()["total"] == 1


def test_the_win_can_be_claimed_only_after_the_wait(monkeypatch):
  now = [1000.0]
  monkeypatch.setattr(time, "monotonic", lambda: now[0])
  room = Rooms().open_for_friends()
  ana, ben = object(), object()
  room.enter(ana, room.sit(ANA, None))
  room.enter(ben, room.sit(BEN, None))
  room.start("g")
  assert room.claim_wait("north") == rooms.IDLE_SECONDS  # It's South's turn.
  assert room.claim_wait("south") is None
  room.leave(ben)
  now[0] += rooms.AWAY_SECONDS - 1
  assert not room.claim("south")
  now[0] += 1
  assert room.claim("south")
  assert (room.winner, room.reason, room.running) == ("south", "claimed", False)


def test_full_rooms_drop_the_emptiest_and_never_one_in_use(monkeypatch):
  monkeypatch.setattr(rooms, "MAX_ROOMS", 2)
  lobby = Rooms()
  busy = lobby.open_for_friends()
  busy.enter(object(), "south")
  idle = lobby.open_for_friends()
  newer = lobby.open_for_friends()
  assert (lobby.get(busy.code), lobby.get(idle.code)) == (busy, None)
  newer.enter(object(), "south")
  with pytest.raises(RoomsFull):
    lobby.open_for_friends()
