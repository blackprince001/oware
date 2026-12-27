import { PlayPage } from "./pages/PlayPage";
import { LivePage } from "./pages/LivePage";
import { RoomPage } from "./pages/RoomPage";
import { MatchPage } from "./pages/MatchPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { GamesPage } from "./pages/GamesPage";
import { ReplayPage } from "./pages/ReplayPage";
import { StatsPage } from "./pages/StatsPage";
import { useHashRoute } from "./hooks/useHashRoute";

export function App() {
  const [route] = useHashRoute();
  if (route.name === "live") return <LivePage />;
  if (route.name === "room") return <RoomPage key={route.code} code={route.code} watch={route.watch} />;
  if (route.name === "match") return <MatchPage />;
  if (route.name === "leaderboard") return <LeaderboardPage />;
  if (route.name === "games") return <GamesPage scope={route.scope} kind={route.kind} />;
  if (route.name === "stats") return <StatsPage scope={route.scope} kind={route.kind} />;
  if (route.name === "replay")
    return <ReplayPage gameId={route.gameId} scope={route.scope} />;
  return <PlayPage />;
}
