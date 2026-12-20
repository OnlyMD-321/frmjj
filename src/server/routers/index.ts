import { router } from "../trpc";
import { authRouter } from "./auth";
import { leaguesRouter } from "./leagues";
import { clubsRouter } from "./clubs";
import { seasonsRouter } from "./seasons";
import { contentRouter } from "./content";
import { athletesRouter } from "./athletes";
import { gradingRouter } from "./grading";
import { insuranceRouter } from "./insurance";
import { tournamentsRouter } from "./tournaments";
import { idCardsRouter } from "./idCards";
import { statsRouter } from "./stats";
import { orgRouter } from "./org";
import { affiliationRouter } from "./affiliation";
import { clubRouter } from "./club";
import { leagueRouter } from "./league";
import { sportdataRouter } from "./sportdata";

/** Root tRPC router — one sub-router per domain module. */
export const appRouter = router({
  auth: authRouter,
  leagues: leaguesRouter,
  clubs: clubsRouter,
  seasons: seasonsRouter,
  content: contentRouter,
  athletes: athletesRouter,
  grading: gradingRouter,
  insurance: insuranceRouter,
  tournaments: tournamentsRouter,
  idCards: idCardsRouter,
  stats: statsRouter,
  org: orgRouter,
  affiliation: affiliationRouter,
  club: clubRouter,
  league: leagueRouter,
  sportdata: sportdataRouter,
});

export type AppRouter = typeof appRouter;
