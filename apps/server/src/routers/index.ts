import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { resumeRouter } from "./resume";
import { userRouter } from "./user";
import { templateRouter } from "./template";
import { coverLetterRouter } from "./cover-letter";
import { portfolioRouter } from "./portfolio";
import { exportRouter } from "./export";
import { aiRouter } from "./ai";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => {
    return "OK";
  }),
  privateData: protectedProcedure.handler(({ context }) => {
    return {
      message: "This is private",
      user: context.session?.user,
    };
  }),
  
  // Feature routers
  resume: resumeRouter,
  user: userRouter,
  template: templateRouter,
  coverLetter: coverLetterRouter,
  portfolio: portfolioRouter,
  export: exportRouter,
  ai: aiRouter,
};

export type AppRouter = typeof appRouter;
