import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { resumeRouter } from "./resume";
import { userRouter } from "./user";
import { templateRouter } from "./template";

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
};

export type AppRouter = typeof appRouter;
