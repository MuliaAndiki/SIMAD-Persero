import type { AppContext } from "@/contex";
import guideController from "@/controllers/GuideController";
import {
  CreateGuideDto,
  GuideIdParam,
  GuideListQuery,
  GuideSlugParam,
  SubmitGuideFeedbackDto,
  UpdateGuideDto,
  UpdateGuideStatusDto,
} from "@/dtos/guide.dto";
import { optionalAuth, requireRole, verifyToken } from "@/middlewares/auth";
import { rateLimit } from "@/middlewares/rateLimit";
import Elysia from "elysia";

class GuideRouter {
  public guideRouter;

  constructor() {
    this.guideRouter = new Elysia({ prefix: "/guides" });
    this.routes();
  }

  private routes() {
    // GET /guides (Public / Authenticated)
    this.guideRouter.get("/", (c: AppContext) => guideController.list(c), {
      beforeHandle: [optionalAuth().beforeHandle],
      query: GuideListQuery,
    });

    // GET /guides/:slug (Public / Authenticated)
    this.guideRouter.get(
      "/:slug",
      (c: AppContext) => guideController.getBySlug(c),
      {
        beforeHandle: [optionalAuth().beforeHandle],
        params: GuideSlugParam,
      },
    );

    // POST /guides/feedback (Public / Authenticated)
    this.guideRouter.post(
      "/feedback",
      (c: AppContext) => guideController.submitFeedback(c),
      {
        beforeHandle: [
          rateLimit({
            windowMs: 60_000,
            max: 30,
            keyPrefix: "guide-feedback",
            message:
              "Terlalu banyak pengiriman feedback. Silakan coba beberapa saat lagi.",
          }).beforeHandle,
          optionalAuth().beforeHandle,
        ],
        body: SubmitGuideFeedbackDto,
      },
    );

    // POST /guides/feedback (Public / Authenticated)
    this.guideRouter.post(
      "/feedback",
      (c: AppContext) => guideController.submitFeedback(c),
      {
        beforeHandle: [
          rateLimit({
            windowMs: 60_000,
            max: 30,
            keyPrefix: "guide-feedback",
            message:
              "Terlalu banyak pengiriman feedback. Silakan coba beberapa saat lagi.",
          }).beforeHandle,
          optionalAuth().beforeHandle,
        ],
        body: SubmitGuideFeedbackDto,
      },
    );

    // POST /guides (HR Admin)
    this.guideRouter.post("/", (c: AppContext) => guideController.create(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(["hr_admin"]).beforeHandle,
      ],
      body: CreateGuideDto,
    });

    // PATCH /guides/:id (HR Admin)
    this.guideRouter.patch(
      "/:id",
      (c: AppContext) => guideController.update(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(["hr_admin"]).beforeHandle,
        ],
        params: GuideIdParam,
        body: UpdateGuideDto,
      },
    );

    // PATCH /guides/:id/status (HR Admin)
    this.guideRouter.patch(
      "/:id/status",
      (c: AppContext) => guideController.updateStatus(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(["hr_admin"]).beforeHandle,
        ],
        params: GuideIdParam,
        body: UpdateGuideStatusDto,
      },
    );

    // DELETE /guides/:id (HR Admin)
    this.guideRouter.delete(
      "/:id",
      (c: AppContext) => guideController.remove(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(["hr_admin"]).beforeHandle,
        ],
        params: GuideIdParam,
      },
    );
  }
}

export default new GuideRouter().guideRouter;
