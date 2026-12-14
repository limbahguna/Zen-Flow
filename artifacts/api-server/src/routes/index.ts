import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tasksRouter from "./tasks";
import moodsRouter from "./moods";
import aiCoachRouter from "./aiCoach";
import journalSentimentRouter from "./journalSentiment";
import accountRouter from "./account";
import aiReportsRouter from "./aiReports";
import subscriptionRouter from "./subscription";
import sleepRouter from "./sleep";
import curhatRouter from "./curhat";
import aiProviderRouter from "./aiProvider";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tasksRouter);
router.use(moodsRouter);
router.use(aiCoachRouter);
router.use(journalSentimentRouter);
router.use(accountRouter);
router.use(aiReportsRouter);
router.use(subscriptionRouter);
router.use(sleepRouter);
router.use(curhatRouter);
router.use(aiProviderRouter);

export default router;
